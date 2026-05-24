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

---

## REST API (API Gateway + Lambda + CloudFormation)

### Architecture

```
Client
  └─▶ API Gateway (REST)   /workouts, /workouts/{date}
          └─▶ Lambda        handler.js  (Node.js 18.x)
                  └─▶ DynamoDB          WorkoutReps table
```

### Endpoints

| Method   | Path                      | Body / Query                          | Description           |
|----------|---------------------------|---------------------------------------|-----------------------|
| `POST`   | `/workouts`               | JSON body (see below)                 | Log a workout         |
| `GET`    | `/workouts/{date}`        | —                                     | List workouts for day |
| `DELETE` | `/workouts/{date}?id=...` | `id` = workoutId from a previous POST | Delete an entry       |

**POST body fields:**

| Field      | Type   | Required | Description                     |
|------------|--------|----------|---------------------------------|
| `exercise` | string | yes      | Exercise name, e.g. "Push-ups"  |
| `reps`     | number | yes      | Number of reps                  |
| `sets`     | number | no       | Number of sets                  |
| `weight`   | number | no       | Weight in kg                    |
| `notes`    | string | no       | Free-form notes                 |
| `date`     | string | no       | `YYYY-MM-DD` (defaults to today)|

### Deploy

```bash
# 1. Set required variables
export DEPLOY_S3_BUCKET=my-deployment-bucket   # must be globally unique
export AWS_PROFILE=default
export AWS_REGION=us-east-1

# 2. Run the deploy script (creates bucket if needed, packages Lambda, deploys stack)
./deploy.sh
```

The script prints the API base URL and example `curl` commands when complete.

### Re-deploy after Lambda changes

```bash
./deploy.sh   # packages, uploads, and updates the stack
```

### Delete the stack

```bash
aws cloudformation delete-stack --stack-name workout-tracker --region us-east-1
```

> The DynamoDB table has `DeletionPolicy: Retain` — it is **not** deleted with the stack.

### CloudFormation parameters

| Parameter          | Default               | Description                        |
|--------------------|-----------------------|------------------------------------|
| `TableName`        | `WorkoutReps`         | DynamoDB table name                |
| `DeploymentBucket` | *(required)*          | S3 bucket for Lambda ZIP           |
| `DeploymentKey`    | `workout-tracker-lambda.zip` | S3 object key             |
| `StageName`        | `prod`                | API Gateway stage                  |
