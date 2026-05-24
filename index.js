#!/usr/bin/env node
import { createTable } from "./src/table.js";
import { logWorkout, listWorkouts, deleteWorkout } from "./src/workouts.js";

const args = process.argv.slice(2);
const command = args[0];

function parseFlags(args) {
  const flags = {};
  for (let i = 1; i < args.length; i++) {
    if (args[i].startsWith("--")) {
      const key = args[i].slice(2);
      const value = args[i + 1] && !args[i + 1].startsWith("--") ? args[++i] : true;
      flags[key] = value;
    }
  }
  return flags;
}

function printWorkouts(items, date) {
  if (items.length === 0) {
    console.log(`No workouts logged for ${date}.`);
    return;
  }
  console.log(`\nWorkouts for ${date}:\n`);
  console.log(
    "  " +
      ["Exercise".padEnd(20), "Reps".padEnd(6), "Sets".padEnd(6), "Weight(kg)".padEnd(12), "Notes"].join(" | ")
  );
  console.log("  " + "-".repeat(65));
  for (const item of items) {
    const row = [
      String(item.exercise).padEnd(20),
      String(item.reps).padEnd(6),
      String(item.sets ?? "-").padEnd(6),
      String(item.weight ?? "-").padEnd(12),
      item.notes ?? "",
    ];
    console.log("  " + row.join(" | "));
  }
  console.log();
}

async function main() {
  switch (command) {
    case "setup": {
      console.log("Setting up DynamoDB table...");
      await createTable();
      break;
    }

    case "log": {
      const flags = parseFlags(args);
      if (!flags.exercise || !flags.reps) {
        console.error("Usage: node index.js log --exercise <name> --reps <n> [--sets <n>] [--weight <kg>] [--notes <text>] [--date YYYY-MM-DD]");
        process.exit(1);
      }
      const item = await logWorkout(flags);
      console.log(`Logged: ${item.exercise} — ${item.reps} reps${item.sets ? ` x ${item.sets} sets` : ""}${item.weight ? ` @ ${item.weight}kg` : ""} on ${item.date}`);
      break;
    }

    case "list": {
      const flags = parseFlags(args);
      const date = flags.date || new Date().toISOString().slice(0, 10);
      const items = await listWorkouts(date);
      printWorkouts(items, date);
      break;
    }

    case "delete": {
      const flags = parseFlags(args);
      if (!flags.date || !flags.id) {
        console.error("Usage: node index.js delete --date YYYY-MM-DD --id <workoutId>");
        process.exit(1);
      }
      await deleteWorkout(flags.date, flags.id);
      console.log(`Deleted workout ${flags.id} from ${flags.date}.`);
      break;
    }

    default: {
      console.log(`
Workout Tracker — DynamoDB CLI

Commands:
  setup                              Create the DynamoDB table
  log   --exercise <name>            Log workout reps
        --reps <n>
        [--sets <n>]
        [--weight <kg>]
        [--notes <text>]
        [--date YYYY-MM-DD]          (defaults to today)
  list  [--date YYYY-MM-DD]          List workouts for a day (defaults to today)
  delete --date YYYY-MM-DD           Delete a specific entry
         --id <workoutId>

Environment variables:
  AWS_PROFILE      AWS credentials profile (default: "default")
  AWS_REGION       AWS region              (default: "us-east-1")
  DYNAMODB_TABLE   DynamoDB table name     (default: "WorkoutReps")
      `);
    }
  }
}

main().catch((err) => {
  console.error("Error:", err.message);
  process.exit(1);
});
