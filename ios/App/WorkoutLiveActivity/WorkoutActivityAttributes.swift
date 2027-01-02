import ActivityKit
import Foundation

public struct WorkoutActivityExercise: Codable, Hashable {
    public var name: String
    public var totalSets: Int
    public var restSeconds: Int
    public var restsAfterSet: Bool

    public init(name: String, totalSets: Int, restSeconds: Int, restsAfterSet: Bool) {
        self.name = name
        self.totalSets = totalSets
        self.restSeconds = restSeconds
        self.restsAfterSet = restsAfterSet
    }
}

public struct WorkoutActivityAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        public var startedAt: Date
        public var currentExerciseIndex: Int
        public var completedSets: [Int]
        public var restEndsAt: Date?
        public var updatedAt: Date

        public init(startedAt: Date, currentExerciseIndex: Int, completedSets: [Int], restEndsAt: Date?, updatedAt: Date) {
            self.startedAt = startedAt
            self.currentExerciseIndex = currentExerciseIndex
            self.completedSets = completedSets
            self.restEndsAt = restEndsAt
            self.updatedAt = updatedAt
        }
    }

    public var sessionID: String
    public var workoutName: String
    public var exercises: [WorkoutActivityExercise]

    public init(sessionID: String, workoutName: String, exercises: [WorkoutActivityExercise]) {
        self.sessionID = sessionID
        self.workoutName = workoutName
        self.exercises = exercises
    }
}
