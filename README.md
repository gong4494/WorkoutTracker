# WorkoutTracker

A Node.js CLI that logs daily workout reps to **AWS DynamoDB**.

## DynamoDB Table Schema

| Attribute   | Type   | Role           | Description                          |
|-------------|--------|----------------|--------------------------------------|
| `date`      | String | Partition key  | Date of workout (`YYYY-MM-DD`)       |
| `workoutId` | String | Sort key       | `{timestamp}#{exercise}` — unique ID |
| `exercise`  | String |                | Exercise name (e.g. "Push-ups")      |
| `reps`      | Number |                | Number of reps                       |
| `sets`      | Number | optional       | Number of sets                       |
| `weight`    | Number | optional       | Weight in kg                         |
| `notes`     | String | optional       | Free-form notes                      |
| `createdAt` | String |                | ISO timestamp of when logged         |

Billing mode: **PAY_PER_REQUEST** (no capacity planning needed).

## Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure AWS credentials** — ensure `~/.aws/credentials` has a profile (default is `default`):
   ```ini
   [default]
   aws_access_key_id = YOUR_KEY
   aws_secret_access_key = YOUR_SECRET
   ```

3. **Create the DynamoDB table**
   ```bash
   node index.js setup
   ```

## Usage

```bash
# Log a workout
node index.js log --exercise "Push-ups" --reps 20 --sets 3

# Log with weight and notes
node index.js log --exercise "Bench Press" --reps 8 --sets 4 --weight 80 --notes "felt strong"

# Log for a specific past date
node index.js log --exercise "Squats" --reps 12 --sets 3 --date 2026-05-23

# List today's workouts
node index.js list

# List workouts for a specific date
node index.js list --date 2026-05-23

# Delete an entry (workoutId shown in list output)
node index.js delete --date 2026-05-24 --id "1748123456789#Push-ups"
```

## Environment Variables

| Variable          | Default      | Description                        |
|-------------------|--------------|------------------------------------|
| `AWS_PROFILE`     | `default`    | AWS credentials profile            |
| `AWS_REGION`      | `us-east-1`  | AWS region                         |
| `DYNAMODB_TABLE`  | `WorkoutReps`| DynamoDB table name                |

Copy `.env.example` to `.env` to override defaults.
