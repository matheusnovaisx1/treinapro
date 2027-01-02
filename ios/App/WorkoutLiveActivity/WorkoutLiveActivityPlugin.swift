import ActivityKit
import Capacitor
import Foundation

@objc(WorkoutLiveActivityPlugin)
public class WorkoutLiveActivityPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "WorkoutLiveActivityPlugin"
    public let jsName = "WorkoutLiveActivity"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "sync", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getState", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "end", returnType: CAPPluginReturnPromise)
    ]

    @objc public func sync(_ call: CAPPluginCall) {
        guard ActivityAuthorizationInfo().areActivitiesEnabled else {
            call.resolve(["active": false])
            return
        }
        guard
            let sessionID = call.getString("sessionID"),
            let startedAtMilliseconds = call.getDouble("startedAt"),
            let rawExercises = call.getArray("exercises") as? [[String: Any]]
        else {
            call.reject("Dados do treino inválidos.")
            return
        }

        let exercises = rawExercises.compactMap { item -> WorkoutActivityExercise? in
            guard let name = item["name"] as? String else { return nil }
            return WorkoutActivityExercise(
                name: name,
                totalSets: max(1, Self.integer(item["totalSets"], fallback: 1)),
                restSeconds: max(0, Self.integer(item["restSeconds"], fallback: 0)),
                restsAfterSet: item["restsAfterSet"] as? Bool ?? true
            )
        }
        guard exercises.count == rawExercises.count else {
            call.reject("Não foi possível ler os exercícios do treino.")
            return
        }

        let counts = (call.getArray("completedSets") ?? []).map { Self.integer($0, fallback: 0) }
        let startedAt = Date(timeIntervalSince1970: startedAtMilliseconds / 1000)
        let restEndsAt = call.getDouble("restEndsAt").map { Date(timeIntervalSince1970: $0 / 1000) }
        let state = WorkoutActivityAttributes.ContentState(
            startedAt: startedAt,
            currentExerciseIndex: max(0, call.getInt("currentIndex") ?? 0),
            completedSets: counts,
            restEndsAt: restEndsAt,
            updatedAt: Date(timeIntervalSince1970: (call.getDouble("updatedAt") ?? Date().timeIntervalSince1970 * 1000) / 1000)
        )
        let attributes = WorkoutActivityAttributes(
            sessionID: sessionID,
            workoutName: call.getString("workoutName") ?? "Treino",
            exercises: exercises
        )

        Task { @MainActor in
            do {
                if let current = Activity<WorkoutActivityAttributes>.activities.first(where: { $0.attributes.sessionID == sessionID }) {
                    if current.content.state.updatedAt > state.updatedAt {
                        call.resolve(Self.payload(current.content.state))
                        return
                    }
                    await current.update(ActivityContent(state: state, staleDate: nil))
                } else {
                    _ = try Activity.request(
                        attributes: attributes,
                        content: ActivityContent(state: state, staleDate: nil),
                        pushType: nil
                    )
                }
                call.resolve(Self.payload(state))
            } catch {
                call.resolve(["active": false, "message": error.localizedDescription])
            }
        }
    }

    @objc public func getState(_ call: CAPPluginCall) {
        guard let sessionID = call.getString("sessionID") else {
            call.reject("Identificador da sessão ausente.")
            return
        }
        let activity = Activity<WorkoutActivityAttributes>.activities.first { $0.attributes.sessionID == sessionID }
        guard let activity else {
            call.resolve(["active": false])
            return
        }
        call.resolve(Self.payload(activity.content.state))
    }

    @objc public func end(_ call: CAPPluginCall) {
        guard let sessionID = call.getString("sessionID") else {
            call.reject("Identificador da sessão ausente.")
            return
        }
        Task { @MainActor in
            let activities = Activity<WorkoutActivityAttributes>.activities.filter { $0.attributes.sessionID == sessionID }
            for activity in activities {
                await activity.end(nil, dismissalPolicy: .immediate)
            }
            call.resolve()
        }
    }

    private static func integer(_ value: Any?, fallback: Int) -> Int {
        if let number = value as? NSNumber { return number.intValue }
        if let number = value as? Int { return number }
        return fallback
    }

    private static func payload(_ state: WorkoutActivityAttributes.ContentState) -> [String: Any] {
        let restEndsAt: Any
        if let date = state.restEndsAt {
            restEndsAt = date.timeIntervalSince1970 * 1000
        } else {
            restEndsAt = NSNull()
        }

        return [
            "active": true,
            "startedAt": state.startedAt.timeIntervalSince1970 * 1000,
            "currentIndex": state.currentExerciseIndex,
            "completedSets": state.completedSets,
            "restEndsAt": restEndsAt,
            "updatedAt": state.updatedAt.timeIntervalSince1970 * 1000
        ]
    }
}

class TreinaProBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(WorkoutLiveActivityPlugin())
        super.capacitorDidLoad()
    }
}
