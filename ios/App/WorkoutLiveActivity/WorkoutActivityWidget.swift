import ActivityKit
import AppIntents
import SwiftUI
import UIKit
import WidgetKit

@available(iOS 17.0, *)
struct MarkWorkoutSetIntent: LiveActivityIntent {
    static var title: LocalizedStringResource = "Marcar série"

    @Parameter(title: "Sessão") var sessionID: String
    @Parameter(title: "Série") var setNumber: Int

    init() {
        sessionID = ""
        setNumber = 0
    }

    init(sessionID: String, setNumber: Int) {
        self.sessionID = sessionID
        self.setNumber = setNumber
    }

    func perform() async throws -> some IntentResult {
        guard let activity = Activity<WorkoutActivityAttributes>.activities.first(where: { $0.attributes.sessionID == sessionID }) else {
            return .result()
        }
        let attributes = activity.attributes
        let oldState = activity.content.state
        guard !attributes.exercises.isEmpty else { return .result() }

        let totals = attributes.exercises.map { max(1, $0.totalSets) }
        var completedSets = oldState.completedSets
        if completedSets.count < totals.count {
            completedSets.append(contentsOf: Array(repeating: 0, count: totals.count - completedSets.count))
        } else if completedSets.count > totals.count {
            completedSets = Array(completedSets.prefix(totals.count))
        }

        let index = min(max(0, oldState.currentExerciseIndex), attributes.exercises.count - 1)
        let exercise = attributes.exercises[index]
        let number = min(max(1, setNumber), totals[index])
        let before = completedSets[index]
        let after = before == number ? number - 1 : number
        completedSets[index] = after

        let isWorkoutComplete = zip(completedSets, totals).allSatisfy { pair in pair.0 >= pair.1 }
        let nextIndex = attributes.exercises.indices.first(where: { completedSets[$0] < totals[$0] }) ?? max(0, attributes.exercises.count - 1)
        let restSeconds = after > before && exercise.restsAfterSet && !isWorkoutComplete ? exercise.restSeconds : 0
        let restEndsAt = restSeconds > 0
            ? Date().addingTimeInterval(TimeInterval(restSeconds))
            : (after <= before ? oldState.restEndsAt : nil)

        let newState = WorkoutActivityAttributes.ContentState(
            startedAt: oldState.startedAt,
            currentExerciseIndex: nextIndex,
            completedSets: completedSets,
            restEndsAt: restEndsAt,
            updatedAt: Date()
        )
        await activity.update(ActivityContent(state: newState, staleDate: nil))
        return .result()
    }
}

@available(iOS 17.0, *)
struct SkipWorkoutRestIntent: LiveActivityIntent {
    static var title: LocalizedStringResource = "Pular descanso"

    @Parameter(title: "Sessão") var sessionID: String

    init() {
        sessionID = ""
    }

    init(sessionID: String) {
        self.sessionID = sessionID
    }

    func perform() async throws -> some IntentResult {
        guard let activity = Activity<WorkoutActivityAttributes>.activities.first(where: { $0.attributes.sessionID == sessionID }) else {
            return .result()
        }
        let oldState = activity.content.state
        let newState = WorkoutActivityAttributes.ContentState(
            startedAt: oldState.startedAt,
            currentExerciseIndex: oldState.currentExerciseIndex,
            completedSets: oldState.completedSets,
            restEndsAt: nil,
            updatedAt: Date()
        )
        await activity.update(ActivityContent(state: newState, staleDate: nil))
        return .result()
    }
}

struct WorkoutLiveActivityWidget: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: WorkoutActivityAttributes.self) { context in
            lockScreen(context)
                .activityBackgroundTint(Color(uiColor: .systemBackground))
                .activitySystemActionForegroundColor(Color.accentColor)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Image(systemName: "dumbbell.fill").foregroundStyle(Color.accentColor)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Text(context.state.startedAt, style: .timer).monospacedDigit()
                }
                DynamicIslandExpandedRegion(.center) {
                    Text(currentExercise(context)?.name ?? context.attributes.workoutName)
                        .font(.headline)
                        .lineLimit(1)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(alignment: .leading, spacing: 8) {
                        if let exercise = currentExercise(context) {
                            setRow(context, exercise: exercise)
                        }
                        restRow(context)
                    }
                }
            } compactLeading: {
                Image(systemName: "dumbbell.fill")
            } compactTrailing: {
                Text(context.state.startedAt, style: .timer).monospacedDigit()
            } minimal: {
                Image(systemName: "dumbbell.fill")
            }
            .keylineTint(.orange)
        }
    }

    private func lockScreen(_ context: ActivityViewContext<WorkoutActivityAttributes>) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text(context.attributes.workoutName)
                    .font(.headline)
                    .lineLimit(1)
                Spacer(minLength: 8)
                Text(context.state.startedAt, style: .timer)
                    .font(.system(.title3, design: .rounded, weight: .bold))
                    .monospacedDigit()
            }
            if let exercise = currentExercise(context) {
                Text(exercise.name)
                    .font(.headline)
                    .lineLimit(2)
                setRow(context, exercise: exercise)
            }
            restRow(context)
        }
        .padding(.vertical, 8)
    }

    private func currentExercise(_ context: ActivityViewContext<WorkoutActivityAttributes>) -> WorkoutActivityExercise? {
        let index = context.state.currentExerciseIndex
        guard context.attributes.exercises.indices.contains(index) else { return nil }
        return context.attributes.exercises[index]
    }

    private func setRow(_ context: ActivityViewContext<WorkoutActivityAttributes>, exercise: WorkoutActivityExercise) -> some View {
        HStack(spacing: 8) {
            ForEach(1...max(1, exercise.totalSets), id: \.self) { number in
                let complete = (context.state.completedSets.indices.contains(context.state.currentExerciseIndex)
                    ? context.state.completedSets[context.state.currentExerciseIndex]
                    : 0) >= number
                setButton(context, number: number, complete: complete)
            }
        }
    }

    @ViewBuilder
    private func setButton(_ context: ActivityViewContext<WorkoutActivityAttributes>, number: Int, complete: Bool) -> some View {
        if #available(iOS 17.0, *) {
            Button(intent: MarkWorkoutSetIntent(sessionID: context.attributes.sessionID, setNumber: number)) {
                WorkoutSetBadge(number: number, complete: complete)
            }
            .buttonStyle(.plain)
        } else {
            WorkoutSetBadge(number: number, complete: complete)
        }
    }

    @ViewBuilder
    private func restRow(_ context: ActivityViewContext<WorkoutActivityAttributes>) -> some View {
        if let restEndsAt = context.state.restEndsAt {
            HStack(spacing: 8) {
                Image(systemName: "hourglass").foregroundStyle(.secondary)
                Text("Descanso").font(.subheadline)
                Spacer()
                Text(restEndsAt, style: .timer).monospacedDigit()
                if #available(iOS 17.0, *) {
                    Button(intent: SkipWorkoutRestIntent(sessionID: context.attributes.sessionID)) {
                        Text("Pular").font(.caption.bold())
                    }
                    .buttonStyle(.bordered)
                }
            }
        }
    }
}

private struct WorkoutSetBadge: View {
    let number: Int
    let complete: Bool

    var body: some View {
        Text(String(number))
            .font(.system(size: 14, weight: .bold, design: .rounded))
            .frame(width: 34, height: 34)
            .background(complete ? Color.green : Color.secondary.opacity(0.2), in: Circle())
            .foregroundStyle(complete ? Color.white : Color.primary)
            .accessibilityLabel("Série " + String(number))
    }
}

@main
struct TreinaProWorkoutLiveActivityBundle: WidgetBundle {
    var body: some Widget {
        WorkoutLiveActivityWidget()
    }
}
