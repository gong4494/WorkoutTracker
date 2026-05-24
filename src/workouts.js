import { PutCommand, QueryCommand, DeleteCommand } from "@aws-sdk/lib-dynamodb";
import { v4 as uuidv4 } from "uuid";
import { dynamo, TABLE_NAME } from "./db.js";

function todayDate() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Log a workout entry for a given date.
 * @param {Object} opts
 * @param {string} opts.exercise  - Exercise name (e.g. "Push-ups")
 * @param {number} opts.reps      - Number of reps
 * @param {number} [opts.sets]    - Number of sets (optional)
 * @param {number} [opts.weight]  - Weight used in kg (optional)
 * @param {string} [opts.notes]   - Free-form notes (optional)
 * @param {string} [opts.date]    - Date override YYYY-MM-DD (defaults to today)
 */
export async function logWorkout({ exercise, reps, sets, weight, notes, date }) {
  const entryDate = date || todayDate();
  const workoutId = `${Date.now()}#${exercise.replace(/\s+/g, "_")}`;

  const item = {
    date: entryDate,
    workoutId,
    exercise,
    reps: Number(reps),
    createdAt: new Date().toISOString(),
    ...(sets !== undefined && { sets: Number(sets) }),
    ...(weight !== undefined && { weight: Number(weight) }),
    ...(notes !== undefined && { notes }),
  };

  await dynamo.send(new PutCommand({ TableName: TABLE_NAME, Item: item }));
  return item;
}

/**
 * List all workout entries for a given date (defaults to today).
 */
export async function listWorkouts(date) {
  const entryDate = date || todayDate();

  const result = await dynamo.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: "#d = :date",
      ExpressionAttributeNames: { "#d": "date" },
      ExpressionAttributeValues: { ":date": entryDate },
    })
  );

  return result.Items || [];
}

/**
 * Delete a workout entry by date and workoutId.
 */
export async function deleteWorkout(date, workoutId) {
  await dynamo.send(
    new DeleteCommand({
      TableName: TABLE_NAME,
      Key: { date, workoutId },
    })
  );
}
