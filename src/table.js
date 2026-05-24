import {
  CreateTableCommand,
  DescribeTableCommand,
  ResourceNotFoundException,
} from "@aws-sdk/client-dynamodb";
import { dynamo, TABLE_NAME } from "./db.js";

export async function tableExists() {
  try {
    await dynamo.send(new DescribeTableCommand({ TableName: TABLE_NAME }));
    return true;
  } catch (err) {
    if (err instanceof ResourceNotFoundException) return false;
    throw err;
  }
}

export async function createTable() {
  if (await tableExists()) {
    console.log(`Table "${TABLE_NAME}" already exists.`);
    return;
  }

  await dynamo.send(
    new CreateTableCommand({
      TableName: TABLE_NAME,
      AttributeDefinitions: [
        { AttributeName: "date", AttributeType: "S" },
        { AttributeName: "workoutId", AttributeType: "S" },
      ],
      KeySchema: [
        { AttributeName: "date", KeyType: "HASH" },
        { AttributeName: "workoutId", KeyType: "RANGE" },
      ],
      BillingMode: "PAY_PER_REQUEST",
    })
  );

  console.log(`Table "${TABLE_NAME}" created successfully.`);
  console.log("Schema:");
  console.log("  Partition key : date       (YYYY-MM-DD)");
  console.log("  Sort key      : workoutId  (timestamp#exercise)");
}
