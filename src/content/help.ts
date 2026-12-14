/** Help centre copy. Plain data so a white-label customer can edit it without touching components. */
export const helpGuides = [
  { title: "Make your first sale", steps: ["Open Point of Sale from the menu.", "Tap products or scan their barcodes to build the cart.", "Pick a customer if you want to keep their history, choose a payment method, and press Charge.", "Print the receipt or email it from the confirmation screen."] },
  { title: "Add and organise products", steps: ["Open Inventory and press Add product.", "Give each size or colour its own variant with a SKU and price.", "Use Categories to group products, and set a minimum stock so low-stock alerts work."] },
  { title: "Keep stock accurate", steps: ["Use Adjust stock for deliveries, returns, damage and counts.", "Use Transfer stock to move products between branches.", "Check Stock History to see exactly who changed what and when."] },
  { title: "Record expenses", steps: ["Open Expenses and press Record expense.", "Choose a category and the branch it belongs to.", "Expenses reduce the estimated profit on the Overview."] },
];

export const helpFaqs = [
  { q: "Why does the point of sale say the payment is simulated?", a: "No payment provider is connected yet. Sales, stock and receipts are recorded normally, but no money moves, and refunds are records only. When a provider such as Paystack or Flutterwave is connected, the same screens take real payments." },
  { q: "Why can't I sell more than the stock shown?", a: "Stock is tracked per branch. The terminal stops you at the quantity on hand at the branch you are selling from. Receive stock with Adjust stock, or transfer it from another branch." },
  { q: "Why can't I delete a customer or product?", a: "Records that appear on past sales are kept so receipts and reports stay correct. Products are removed from the catalogue instead (archived), and customers with purchases cannot be deleted." },
  { q: "Who can give discounts or refunds?", a: "Cashiers can give discounts of up to 10%. Refunds need the refund permission, which managers and owners have by default." },
  { q: "Which barcode scanners work?", a: "Any USB or Bluetooth scanner that types the code and presses Enter works in the product search box and the Scan barcode window. Camera scanning works in browsers that support it." },
];

export const helpShortcuts = [
  { keys: "⌘ K  /  Ctrl K", action: "Focus the search box on the Overview" },
  { keys: "Enter", action: "In POS search: add the matching product, or the product with that exact barcode or SKU" },
  { keys: "Esc", action: "Close search results and dialogs" },
];
