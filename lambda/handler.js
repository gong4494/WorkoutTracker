'use strict';

const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, PutCommand, QueryCommand, DeleteCommand } = require('@aws-sdk/lib-dynamodb');

const TABLE_NAME = process.env.TABLE_NAME || 'WorkoutReps';

const dynamo = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});

const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
};

function res(statusCode, body) {
  return { statusCode, headers: CORS_HEADERS, body: JSON.stringify(body) };
}

function todayDate() {
  return new Date().toISOString().slice(0, 10);
}

async function postWorkout(event) {
  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return res(400, { error: 'Invalid JSON body' });
  }

  const { exercise, reps, sets, weight, notes, date } = body;
  if (!exercise || reps === undefined) {
    return res(400, { error: '"exercise" and "reps" are required' });
  }

  const entryDate = date || todayDate();
  const workoutId = `${Date.now()}#${exercise.replace(/\s+/g, '_')}`;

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
  return res(201, item);
}

async function getWorkouts(event) {
  const date = (event.pathParameters || {}).date;
  if (!date) return res(400, { error: '"date" path parameter is required' });

  const result = await dynamo.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: '#d = :date',
      ExpressionAttributeNames: { '#d': 'date' },
      ExpressionAttributeValues: { ':date': date },
    })
  );

  return res(200, { date, count: result.Count, workouts: result.Items || [] });
}

async function deleteWorkout(event) {
  const date = (event.pathParameters || {}).date;
  const workoutId = (event.queryStringParameters || {}).id;

  if (!date) return res(400, { error: '"date" path parameter is required' });
  if (!workoutId) return res(400, { error: 'Query parameter "id" (workoutId) is required' });

  await dynamo.send(
    new DeleteCommand({ TableName: TABLE_NAME, Key: { date, workoutId } })
  );

  return res(200, { message: 'Deleted', date, workoutId });
}

exports.handler = async (event) => {
  const method = event.httpMethod;
  const resource = event.resource;

  console.log(`${method} ${resource}`);

  try {
    if (method === 'OPTIONS') return res(200, {});

    if (method === 'POST'   && resource === '/workouts')        return await postWorkout(event);
    if (method === 'GET'    && resource === '/workouts/{date}') return await getWorkouts(event);
    if (method === 'DELETE' && resource === '/workouts/{date}') return await deleteWorkout(event);

    return res(404, { error: `${method} ${resource} not found` });
  } catch (err) {
    console.error(err);
    return res(500, { error: err.message });
  }
};
