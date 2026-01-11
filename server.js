const express = require("express");
const cors = require("cors");
const fs = require("fs");
const axios = require("axios");
const Razorpay = require("razorpay");

const app = express();
app.use(cors());
app.use(express.json());

const ORDERS_FILE = "orders.json";

// Razorpay
const razorpay = new Razorpay({
  key_id: "rzp_live_S2TcVdjNb57se6",
  key_secret: "RDDc2bDMc83cGV8YGmTEXvhD"
});

// Telegram config
const TELEGRAM_TOKEN = "8295188108:AAGoIc9bQsDovuFuU2krnfvoj8pHHI-NW1E";
const TELEGRAM_CHAT_ID = "2138578196";

// Owner WhatsApp
const OWNER_WHATSAPP = "917093865659";

// Telegram sender
async function sendTelegram(msg) {
  try {
    await axios.post(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      chat_id: TELEGRAM_CHAT_ID,
      text: msg
    });
  } catch (e) {
    console.error("Telegram error:", e.message);
  }
}

// Health check
app.get("/test", (req, res) => res.send("Backend OK"));

// Orders list
app.get("/orders", (req, res) => {
  try {
    if (!fs.existsSync(ORDERS_FILE)) return res.json([]);
    res.json(JSON.parse(fs.readFileSync(ORDERS_FILE, "utf8")));
  } catch {
    res.status(500).json({ error: "Failed to load orders" });
  }
});

// Create Razorpay Order
app.post("/create-razorpay-order", async (req, res) => {
  try {
    const { amount } = req.body;
    const order = await razorpay.orders.create({
      amount: amount * 100,
      currency: "INR",
      receipt: "GSN_" + Date.now()
    });
    res.json(order);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Razorpay order failed" });
  }
});

// Save order + notify
app.post("/order", async (req, res) => {
  try {
    const order = req.body;
    if (!order.cart || order.cart.length === 0) {
      return res.status(400).json({ error: "Cart empty" });
    }

    order.id = "GSN" + Date.now();
    order.date = new Date().toLocaleString();

    let orders = fs.existsSync(ORDERS_FILE)
      ? JSON.parse(fs.readFileSync(ORDERS_FILE, "utf8"))
      : [];

    orders.push(order);
    fs.writeFileSync(ORDERS_FILE, JSON.stringify(orders, null, 2));

    const total = order.cart.reduce((s,i)=>s+i.price*(i.qty||1),0);

    const items = order.cart.map((i,n)=>
      `${n+1}. ${i.name} (${i.size}) x${i.qty||1} — ₹${i.price}`
    ).join("\n");

    const msg = `🛒 *NEW ORDER*
ID: ${order.id}
Name: ${order.name}
Mobile: ${order.mobile}
Address: ${order.street}, ${order.city} - ${order.pincode}

Items:
${items}

Total: ₹${total}
Payment: ${order.payment}`;

    await sendTelegram(msg);

    const waLink = `https://wa.me/${OWNER_WHATSAPP}?text=` + encodeURIComponent(msg);

    res.json({ success:true, orderId:order.id, ownerWa: waLink });

  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Order failed" });
  }
});

app.listen(5000, () => console.log("Server running on http://localhost:5000"));