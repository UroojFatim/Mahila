import { NextResponse } from "next/server";
import { getDatabase } from "../../../lib/mongodb";

export const GET = async () => {
  try {
    const db = await getDatabase();
    
    // Try to connect and ping
    const adminDb = db.admin();
    const status = await adminDb.ping();
    
    return NextResponse.json({
      status: "Connected to MongoDB",
      // Report the ACTUAL connected database name (was hardcoded "tMust", which
      // made this endpoint unusable for verifying which DB is live).
      database: db.databaseName,
      ping: status,
    });
  } catch (error) {
    console.error("MongoDB connection test failed:", error);
    return NextResponse.json(
      {
        status: "Failed to connect to MongoDB",
        error: String(error),
        message: "Check your MONGODB_URI environment variable",
      },
      { status: 500 }
    );
  }
};
