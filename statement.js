const fs = require("fs");
const path = require("path");

module.exports = {
  statement,
  generateAllStatements,
  getAnalytics,
  getNotifications,
  getProviderPayments,
};

function updateAnalytics(
  invoice,
  totalAmount,
  volumeCredits,
  providerPayments
) {
  const analyticsPath = path.join(__dirname, "analytics.json");
  const analytics = JSON.parse(fs.readFileSync(analyticsPath, "utf8"));

  analytics.totalPayments += totalAmount;
  analytics.totalCredits += volumeCredits;
  analytics.performancesCount += invoice.performances.length;
  analytics.theatersServed += 1;

  for (let perf of invoice.performances) {
    analytics.popularPlays[perf.playID] =
      (analytics.popularPlays[perf.playID] || 0) + 1;
  }

  for (let provider in providerPayments) {
    analytics.providerPayments[provider] =
      (analytics.providerPayments[provider] || 0) + providerPayments[provider];
  }

  fs.writeFileSync(analyticsPath, JSON.stringify(analytics, null, 4));
}

function sendNotification(theater, totalAmount, volumeCredits, month) {
  const notificationsPath = path.join(__dirname, "notifications.json");
  const notifications = JSON.parse(fs.readFileSync(notificationsPath, "utf8"));

  const notification = {
    timestamp: new Date().toISOString(),
    theater: theater,
    message: `Payment statement for ${theater} (${month}). Total owed to providers: €${(
      totalAmount / 100
    ).toFixed(2)}, Loyalty credits: ${volumeCredits}`,
  };

  notifications.push(notification);
  fs.writeFileSync(notificationsPath, JSON.stringify(notifications, null, 4));
}

function statement(invoice, plays) {
  let totalAmount = 0;
  let volumeCredits = 0;
  const providerPayments = {};

  let result = `Payment Statement for ${invoice.theater}\n`;
  result += `Period: ${invoice.month}\n`;
  result += `${"-".repeat(50)}\n`;

  const format = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 2,
  }).format;

  for (let perf of invoice.performances) {
    const play = plays[perf.playID];
    let thisAmount = 0;

    switch (play.type) {
      case "tragedy":
        thisAmount = 40000;
        if (perf.audience > 30) {
          thisAmount += 1000 * (perf.audience - 30);
        }
        break;
      case "comedy":
        thisAmount = 30000;
        if (perf.audience > 20) {
          thisAmount += 10000 + 500 * (perf.audience - 20);
        }
        thisAmount += 300 * perf.audience;
        break;
      default:
        throw new Error(`unknown type: ${play.type}`);
    }

    volumeCredits += Math.max(perf.audience - 30, 0);
    if ("comedy" === play.type) volumeCredits += Math.floor(perf.audience / 5);

    providerPayments[play.provider] =
      (providerPayments[play.provider] || 0) + thisAmount;

    result += `  ${play.name} (${play.provider}): ${format(
      thisAmount / 100
    )} (${perf.audience} seats)\n`;
    totalAmount += thisAmount;
  }

  result += `${"-".repeat(50)}\n`;
  result += `Total owed to providers: ${format(totalAmount / 100)}\n`;
  result += `Loyalty credits earned: ${volumeCredits}\n`;

  updateAnalytics(invoice, totalAmount, volumeCredits, providerPayments);
  sendNotification(invoice.theater, totalAmount, volumeCredits, invoice.month);

  return result;
}

function generateAllStatements(invoices, plays) {
  let allStatements = "";
  for (let invoice of invoices) {
    allStatements += statement(invoice, plays) + "\n" + "=".repeat(50) + "\n\n";
  }
  return allStatements;
}

function getAnalytics() {
  const analytics = JSON.parse(
    fs.readFileSync(path.join(__dirname, "analytics.json"), "utf8")
  );
  const format = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format;

  let result = "=== ANALYTICS REPORT ===\n";
  result += `Total Payments to Providers: ${format(
    analytics.totalPayments / 100
  )}\n`;
  result += `Total Loyalty Credits Issued: ${analytics.totalCredits}\n`;
  result += `Total Performances: ${analytics.performancesCount}\n`;
  result += `Theaters Processed: ${analytics.theatersServed}\n`;
  result += "\nPopular Plays:\n";

  // Sort plays by popularity
  const sortedPlays = Object.entries(analytics.popularPlays).sort(
    (a, b) => b[1] - a[1]
  );

  for (let [playID, count] of sortedPlays) {
    result += `  ${playID}: ${count} performances\n`;
  }

  return result;
}

// Get recent notifications
function getNotifications(limit = 5) {
  const notifications = JSON.parse(
    fs.readFileSync(path.join(__dirname, "notifications.json"), "utf8")
  );
  const recent = notifications.slice(-limit).reverse();

  let result = "=== RECENT NOTIFICATIONS ===\n";
  for (let notif of recent) {
    result += `[${notif.timestamp}] ${notif.message}\n`;
  }

  return result;
}

// Provider Payment Service - könnte später ein eigener Microservice sein
function getProviderPayments() {
  const analytics = JSON.parse(
    fs.readFileSync(path.join(__dirname, "analytics.json"), "utf8")
  );
  const format = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 2,
  }).format;

  let result = "=== PROVIDER PAYMENTS SUMMARY ===\n";

  // Sort providers by payment amount
  const sortedProviders = Object.entries(analytics.providerPayments || {}).sort(
    (a, b) => b[1] - a[1]
  );

  if (sortedProviders.length === 0) {
    result += "No payments recorded yet.\n";
  } else {
    for (let [provider, amount] of sortedProviders) {
      result += `  ${provider}: ${format(amount / 100)}\n`;
    }
  }

  return result;
}
