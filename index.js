const {
  statement,
  generateAllStatements,
  getAnalytics,
  getNotifications,
  getProviderPayments,
} = require("./statement");
const plays = require("./plays.json");
const invoices = require("./invoices.json");

console.log("=== THEATER PAYMENT MANAGEMENT SYSTEM ===\n");

// Generate payment statements for all theaters
console.log(generateAllStatements(invoices, plays));

// Show provider payments
console.log(getProviderPayments());
console.log("\n");

// Show analytics
console.log(getAnalytics());
console.log("\n");

// Show notifications
console.log(getNotifications());
