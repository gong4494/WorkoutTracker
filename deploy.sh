#!/usr/bin/env bash
# deploy.sh — Package Lambda, upload to S3, deploy/update CloudFormation stack.
#
# Required env var:
#   DEPLOY_S3_BUCKET   S3 bucket for Lambda deployment artifacts
#
# Optional env vars (all have defaults):
#   AWS_PROFILE        ~/.aws credentials profile  (default: default)
#   AWS_REGION         AWS region                  (default: us-east-1)
#   STACK_NAME         CloudFormation stack name   (default: workout-tracker)
#   DYNAMODB_TABLE     DynamoDB table name         (default: WorkoutReps)
#   STAGE_NAME         API Gateway stage           (default: prod)

set -euo pipefail

# ── Config ────────────────────────────────────────────────────────────────────
PROFILE="${AWS_PROFILE:-default}"
REGION="${AWS_REGION:-us-east-1}"
STACK_NAME="${STACK_NAME:-workout-tracker}"
TABLE_NAME="${DYNAMODB_TABLE:-WorkoutReps}"
STAGE_NAME="${STAGE_NAME:-prod}"
S3_KEY="workout-tracker-lambda.zip"
TEMPLATE="cloudformation/template.yaml"
LAMBDA_DIR="lambda"

if [[ -z "${DEPLOY_S3_BUCKET:-}" ]]; then
  echo "ERROR: DEPLOY_S3_BUCKET is not set."
  echo "  export DEPLOY_S3_BUCKET=<your-s3-bucket-name>"
  exit 1
fi

AWS="aws --region $REGION --profile $PROFILE"

# ── Create S3 bucket if it doesn't exist ─────────────────────────────────────
echo "==> Ensuring S3 bucket exists: $DEPLOY_S3_BUCKET"
if ! $AWS s3 ls "s3://$DEPLOY_S3_BUCKET" &>/dev/null; then
  if [[ "$REGION" == "us-east-1" ]]; then
    $AWS s3api create-bucket --bucket "$DEPLOY_S3_BUCKET"
  else
    $AWS s3api create-bucket --bucket "$DEPLOY_S3_BUCKET" \
      --create-bucket-configuration LocationConstraint="$REGION"
  fi
  $AWS s3api put-bucket-versioning --bucket "$DEPLOY_S3_BUCKET" \
    --versioning-configuration Status=Enabled
  echo "    Created bucket $DEPLOY_S3_BUCKET"
else
  echo "    Bucket already exists."
fi

# ── Package Lambda ────────────────────────────────────────────────────────────
echo "==> Packaging Lambda from $LAMBDA_DIR/ ..."
(cd "$LAMBDA_DIR" && zip -qr "../$S3_KEY" . --exclude "*.DS_Store")
echo "    $(du -sh "$S3_KEY" | cut -f1) — $S3_KEY"

# ── Upload to S3 ──────────────────────────────────────────────────────────────
echo "==> Uploading to s3://$DEPLOY_S3_BUCKET/$S3_KEY ..."
$AWS s3 cp "$S3_KEY" "s3://$DEPLOY_S3_BUCKET/$S3_KEY"

# ── Deploy CloudFormation ─────────────────────────────────────────────────────
echo "==> Deploying stack: $STACK_NAME ..."
$AWS cloudformation deploy \
  --stack-name "$STACK_NAME" \
  --template-file "$TEMPLATE" \
  --capabilities CAPABILITY_NAMED_IAM \
  --parameter-overrides \
    TableName="$TABLE_NAME" \
    DeploymentBucket="$DEPLOY_S3_BUCKET" \
    DeploymentKey="$S3_KEY" \
    StageName="$STAGE_NAME" \
  --no-fail-on-empty-changeset

# ── Print outputs ─────────────────────────────────────────────────────────────
echo ""
echo "==> Stack outputs:"
$AWS cloudformation describe-stacks \
  --stack-name "$STACK_NAME" \
  --query "Stacks[0].Outputs" \
  --output table

# ── Extract base URL and print usage ─────────────────────────────────────────
BASE_URL=$($AWS cloudformation describe-stacks \
  --stack-name "$STACK_NAME" \
  --query "Stacks[0].Outputs[?OutputKey=='ApiBaseUrl'].OutputValue" \
  --output text)

echo ""
echo "==> API ready at: $BASE_URL"
echo ""
echo "Example requests:"
echo "  # Log a workout"
echo "  curl -s -X POST $BASE_URL/workouts \\"
echo "    -H 'Content-Type: application/json' \\"
echo "    -d '{\"exercise\":\"Push-ups\",\"reps\":20,\"sets\":3}' | jq"
echo ""
echo "  # List today's workouts"
echo "  curl -s $BASE_URL/workouts/\$(date +%F) | jq"
echo ""
echo "  # Delete a workout"
echo "  curl -s -X DELETE \"$BASE_URL/workouts/\$(date +%F)?id=<workoutId>\" | jq"

# ── Cleanup ───────────────────────────────────────────────────────────────────
rm -f "$S3_KEY"
