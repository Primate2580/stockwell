/**
 * Demo data: "Kora Apparel Ltd", a Nigerian retailer with three branches.
 *
 *   npm run db:seed                 -> creates the demo business (skips if it already exists)
 *   npm run db:seed -- --reset-demo -> deletes ONLY the demo business and demo users, then recreates them
 *
 * The seed never touches any other business. Every figure is generated, deterministic
 * (fixed random seed) and clearly fictional. Stock is a consistent ledger: opening stock
 * plus every movement equals the current stock level.
 */
import "dotenv/config";
import { randomUUID } from "node:crypto";
import argon2 from "argon2";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "../src/generated/prisma/client";
import { calcTotals, fromMinor, toMinor } from "../src/lib/money";
import { forPg } from "../src/lib/db-url";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: forPg((process.env.DIRECT_URL ?? process.env.DATABASE_URL)!) }) });

const SLUG = "kora-apparel";
const DEMO_PASSWORD = "Stockwell#2026";
const DEMO_EMAILS = ["adaeze@koraapparel.com", "chidi@koraapparel.com", "tolu@koraapparel.com", "yusuf@koraapparel.com"];

// Tuning knobs for the dashboard figures.
const DAYS = 60;
const ORDERS_PER_DAY = 114;
const TARGET_INVENTORY_COST = 31_640_000; // ₦
const TARGET_30D_EXPENSES = 38_410_000; // ₦
const TARGET_VARIANTS = 486;

// ───────────── deterministic randomness ─────────────
function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(20261208);
const int = (min: number, max: number) => Math.floor(rnd() * (max - min + 1)) + min;
const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rnd() * arr.length)]!;
function weighted<T>(items: readonly T[], weight: (t: T) => number, total: number): T {
  let r = rnd() * total;
  for (const it of items) { r -= weight(it); if (r <= 0) return it; }
  return items[items.length - 1]!;
}
const chunks = <T,>(arr: T[], n: number) => Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, i * n + n));
async function insertMany<T>(rows: T[], fn: (batch: T[]) => Promise<unknown>, size = 1500) {
  for (const b of chunks(rows, size)) await fn(b);
}

// ───────────── reset (demo business only) ─────────────
async function resetDemo() {
  const biz = await db.business.findUnique({ where: { slug: SLUG } });
  if (biz) {
    const where = { businessId: biz.id };
    await db.refundItem.deleteMany({ where });
    await db.refund.deleteMany({ where });
    await db.payment.deleteMany({ where });
    await db.orderItem.deleteMany({ where });
    await db.order.deleteMany({ where });
    await db.stockMovement.deleteMany({ where });
    await db.stockTransferItem.deleteMany({ where });
    await db.stockTransfer.deleteMany({ where });
    await db.purchaseOrderItem.deleteMany({ where });
    await db.purchaseOrder.deleteMany({ where });
    await db.stockLevel.deleteMany({ where });
    await db.productVariant.deleteMany({ where });
    await db.product.deleteMany({ where });
    await db.category.deleteMany({ where });
    await db.supplier.deleteMany({ where });
    await db.customer.deleteMany({ where });
    await db.expense.deleteMany({ where });
    await db.payout.deleteMany({ where });
    await db.bankAccount.deleteMany({ where });
    await db.membershipBranch.deleteMany({ where });
    await db.membership.deleteMany({ where });
    await db.invitation.deleteMany({ where });
    await db.onboardingTask.deleteMany({ where });
    await db.documentSequence.deleteMany({ where });
    await db.notification.deleteMany({ where });
    await db.auditLog.deleteMany({ where });
    await db.outboxEmail.deleteMany({ where });
    await db.branch.deleteMany({ where });
    await db.business.delete({ where: { id: biz.id } });
  }
  await db.session.deleteMany({ where: { user: { email: { in: DEMO_EMAILS } } } });
  await db.verificationCode.deleteMany({ where: { user: { email: { in: DEMO_EMAILS } } } });
  await db.user.deleteMany({ where: { email: { in: DEMO_EMAILS } } });
}

// ───────────── catalogue definition ─────────────
type CatDef = {
  name: string; slug: string; supplier: string; price: [number, number]; sizes: string[]; minStock: [number, number];
  types: { name: string; material: string }[];
};
const COLOURS = ["Indigo", "Sand", "Olive", "Terracotta", "Natural", "Espresso", "Ochre", "Charcoal", "Ivory", "Navy", "Forest", "Rust"];

const CATS: CatDef[] = [
  { name: "Apparel", slug: "apparel", supplier: "Kano Textiles Ltd", price: [12000, 45000], sizes: ["S", "M", "L", "XL"], minStock: [1, 4],
    types: [
      { name: "Ankara Shirt", material: "Printed cotton" }, { name: "Linen Trouser", material: "Washed linen" },
      { name: "Kaftan", material: "Soft poplin" }, { name: "Agbada Set", material: "Brocade" },
      { name: "Senator Suit", material: "Cashmere blend" }, { name: "Boubou", material: "Embroidered voile" },
      { name: "Ankara Dress", material: "Wax print cotton" }, { name: "Lace Blouse", material: "French lace" },
      { name: "Polo Shirt", material: "Piqué cotton" }, { name: "Chino Short", material: "Stretch twill" },
      { name: "Hooded Jacket", material: "Brushed fleece" }, { name: "Adire Wrap Skirt", material: "Hand-dyed cotton" },
    ] },
  { name: "Footwear", slug: "footwear", supplier: "Aba Leather Guild", price: [15000, 60000], sizes: ["EU 40", "EU 42", "EU 44", "EU 45"], minStock: [1, 3],
    types: [
      { name: "Leather Sandal", material: "Full-grain cowhide" }, { name: "Suede Loafer", material: "Goat suede" },
      { name: "Canvas Sneaker", material: "Cotton canvas" }, { name: "Ankara Slide", material: "Fabric and rubber sole" },
      { name: "Leather Boot", material: "Oiled leather" }, { name: "Beaded Slipper", material: "Leather and glass beads" },
    ] },
  { name: "Accessories", slug: "accessories", supplier: "Ogun Craft Co-op", price: [6000, 35000], sizes: ["One size"], minStock: [1, 4],
    types: [
      { name: "Raffia Bag", material: "Natural raffia" }, { name: "Leather Belt", material: "Vegetable-tanned leather" },
      { name: "Beaded Necklace", material: "Glass beads" }, { name: "Aso-oke Cap", material: "Hand-woven aso-oke" },
      { name: "Leather Wallet", material: "Cowhide" }, { name: "Straw Hat", material: "Woven palm leaf" },
      { name: "Silk Scarf", material: "Printed silk" }, { name: "Brass Bracelet", material: "Cast brass" },
    ] },
  { name: "Home & Living", slug: "home-living", supplier: "Ibadan Print Co.", price: [8000, 70000], sizes: ["Standard", "Large"], minStock: [1, 3],
    types: [
      { name: "Woven Basket", material: "Hand-woven grass" }, { name: "Ceramic Mug", material: "Glazed stoneware" },
      { name: "Adire Cushion Cover", material: "Hand-dyed cotton" }, { name: "Raffia Placemat", material: "Natural raffia" },
      { name: "Table Runner", material: "Ankara print" }, { name: "Brass Candle Holder", material: "Cast brass" },
      { name: "Throw Blanket", material: "Aso-oke weave" },
    ] },
  { name: "Beauty & Care", slug: "beauty-care", supplier: "Onitsha Wholesale Hub", price: [3000, 25000], sizes: ["100ml", "250ml", "500ml"], minStock: [2, 6],
    types: [
      { name: "Shea Butter", material: "Raw unrefined shea" }, { name: "African Black Soap", material: "Plantain ash and palm oil" },
      { name: "Hair Oil", material: "Castor and coconut oil" }, { name: "Body Scrub", material: "Sugar and shea" },
      { name: "Perfume Oil", material: "Alcohol-free oil" }, { name: "Lip Balm", material: "Beeswax and shea" },
    ] },
  { name: "Textiles", slug: "textiles", supplier: "Lagos Dye Works", price: [10000, 80000], sizes: ["6 yards"], minStock: [1, 4],
    types: [
      { name: "Ankara Fabric", material: "Wax-print cotton" }, { name: "Aso-oke Fabric", material: "Hand-loomed strip weave" },
      { name: "Lace Fabric", material: "Swiss voile lace" }, { name: "Adire Fabric", material: "Resist-dyed cotton" },
      { name: "Kente Strip Cloth", material: "Silk and cotton weave" }, { name: "Guinea Brocade", material: "Damask brocade" },
    ] },
];
const SUPPLIERS = ["Kano Textiles Ltd", "Aba Leather Guild", "Ogun Craft Co-op", "Ibadan Print Co.", "Onitsha Wholesale Hub", "Lagos Dye Works"];

type VariantSeed = {
  id: string; productId: string; productName: string; variantName: string; sku: string; barcode: string;
  cost: number; price: number; minStock: number; weight: number; hero: boolean; finalQty: number; categorySlug: string;
};

type ProductSeed = {
  id: string; name: string; description: string; categorySlug: string; supplierName: string;
};

const HEROES = [
  { name: "Adire Linen Shirt", variant: "Indigo", sku: "KRA-104", barcode: "615110004821", price: 28500, cost: 17100, min: 15, qty: 6, w: 9, cat: "apparel", sup: "Kano Textiles Ltd", desc: "Hand-dyed cotton · Sizes M, L, XL · Indigo" },
  { name: "Lagos Leather Slides", variant: "Espresso", sku: "KRA-188", barcode: "615110004902", price: 24000, cost: 13200, min: 12, qty: 48, w: 8, cat: "footwear", sup: "Aba Leather Guild", desc: "Full-grain cowhide · EU 40-45 · Espresso" },
  { name: "Tailored Chino Trouser", variant: "Sand", sku: "KRA-312", barcode: "615110005114", price: 34000, cost: 22100, min: 10, qty: 0, w: 6, cat: "apparel", sup: "Kano Textiles Ltd", desc: "Stretch twill · Waist 30-36 · Sand" },
  { name: "Woven Market Tote", variant: "Natural", sku: "KRA-209", barcode: "615110004988", price: 19000, cost: 11020, min: 10, qty: 31, w: 7.5, cat: "accessories", sup: "Ogun Craft Co-op", desc: "Natural raffia & leather strap · One size" },
  { name: "Adire Resort Shirt", variant: "Indigo", sku: "KRA-410", barcode: "615110005220", price: 26500, cost: 15900, min: 12, qty: 19, w: 3, cat: "apparel", sup: "Kano Textiles Ltd", desc: "Hand-dyed cotton · Sizes M, L, XL · Sky" },
  { name: "Raffia Weekender Bag", variant: "Natural", sku: "KRA-422", barcode: "615110005336", price: 32000, cost: 18500, min: 8, qty: 14, w: 3, cat: "accessories", sup: "Ogun Craft Co-op", desc: "Natural raffia & leather trim · One size" },
] as const;

function buildCatalogue() {
  const products: ProductSeed[] = [];
  const variants: VariantSeed[] = [];
  let skuN = 500;
  let barN = 610_000;

  for (const h of HEROES) {
    const pid = randomUUID();
    products.push({ id: pid, name: h.name, description: h.desc, categorySlug: h.cat, supplierName: h.sup });
    variants.push({
      id: randomUUID(), productId: pid, productName: h.name, variantName: h.variant, sku: h.sku, barcode: h.barcode,
      cost: h.cost, price: h.price, minStock: h.min, weight: h.w, hero: true, finalQty: h.qty, categorySlug: h.cat,
    });
  }

  outer: for (let pass = 0; pass < 6; pass++) {
    for (const cat of CATS) {
      for (const t of cat.types) {
        const colour = pick(COLOURS);
        const name = `${colour} ${t.name}`;
        if (products.some((p) => p.name === name)) continue;
        const pid = randomUUID();
        const price = Math.round(int(cat.price[0], cat.price[1]) / 500) * 500;
        const costRatio = 0.55 + rnd() * 0.2;
        const sizes = cat.sizes.length > 2 && rnd() < 0.25 ? cat.sizes.slice(1) : cat.sizes;
        products.push({
          id: pid, name, categorySlug: cat.slug, supplierName: cat.supplier,
          description: `${t.material} · ${sizes.length > 1 ? `${sizes[0]}–${sizes[sizes.length - 1]}` : sizes[0]} · ${colour}`,
        });
        for (const s of sizes) {
          if (variants.length >= TARGET_VARIANTS) break outer;
          const sku = `KRA-${skuN++}`;
          const key = String(barN++).padStart(6, "0");
          variants.push({
            id: randomUUID(), productId: pid, productName: name, variantName: sizes.length > 1 ? s : colour, sku, barcode: `615110${key}`,
            cost: Math.round((price * costRatio) / 100) * 100, price, minStock: int(cat.minStock[0], cat.minStock[1]), weight: 0.6 + rnd() * 0.8,
            hero: false, finalQty: 0, categorySlug: cat.slug,
          });
        }
      }
    }
  }
  return { products, variants };
}

// ───────────── people ─────────────
const FIRST = ["Chinedu", "Ngozi", "Ibrahim", "Funke", "Adaeze", "Tunde", "Amaka", "Kemi", "Emeka", "Bola", "Sade", "Yusuf", "Halima", "Segun", "Ifeoma", "Obinna", "Zainab", "Femi", "Chioma", "Musa", "Aisha", "Tobi", "Nneka", "Damilola", "Uche", "Folake", "Kelechi", "Bisi", "Ahmed", "Titi"];
const LAST = ["Eze", "Adewale", "Musa", "Akindele", "Okafor", "Adeyemi", "Okonkwo", "Balogun", "Nwosu", "Ogunleye", "Bello", "Abubakar", "Ojo", "Obi", "Lawal", "Danjuma", "Ibe", "Fashola", "Onyeama", "Yakubu", "Olatunji", "Chukwu", "Salami", "Afolabi"];
const AREAS = ["Lekki Phase 1", "Abuja Wuse II", "Kano Sabon Gari", "Ikeja GRA", "Victoria Island", "Yaba", "Surulere", "Maitama", "Ikoyi", "Ajah", "Garki", "Ibadan Bodija", "Port Harcourt GRA", "Enugu Independence Layout", "Magodo", "Gwarinpa"];

async function main() {
  try {
    await db.business.count();
  } catch (e) {
    if ((e as { code?: string })?.code === "P2021") {
      console.error("\nThe database tables do not exist yet.\nRun  npm run db:deploy  first (it must finish without errors), then run the seed again.");
      process.exitCode = 1;
      return;
    }
    throw e;
  }
  if (process.argv.includes("--reset-demo")) {
    console.log("Resetting demo business and demo users only…");
    await resetDemo();
  }
  if (await db.business.findUnique({ where: { slug: SLUG } })) {
    console.log(`Demo business "${SLUG}" already exists. Nothing changed. Use "-- --reset-demo" to recreate it.`);
    return;
  }
  if (await db.user.findFirst({ where: { email: { in: DEMO_EMAILS } } })) {
    throw new Error("A demo user already exists without the demo business. Run the seed with --reset-demo.");
  }

  const now = new Date();
  const dayMs = 86_400_000;
  const startOfToday = new Date(now); startOfToday.setHours(0, 0, 0, 0);
  const at = (daysAgo: number, hour: number, minute = 0) => {
    const d = new Date(startOfToday.getTime() - daysAgo * dayMs);
    d.setHours(hour, minute, int(0, 59), 0);
    return d;
  };
  const minutesAgo = (m: number) => new Date(now.getTime() - m * 60_000);

  // ── users & business ──
  const hash = await argon2.hash(DEMO_PASSWORD);
  const mkUser = (firstName: string, lastName: string, email: string, phone: string) =>
    db.user.create({ data: { firstName, lastName, email, phone, passwordHash: hash, emailVerifiedAt: at(DAYS, 9) } });
  const [adaeze, chidi, tolu, yusuf] = await Promise.all([
    mkUser("Adaeze", "Okafor", "adaeze@koraapparel.com", "+2348034128890"),
    mkUser("Chidi", "Nwosu", "chidi@koraapparel.com", "+2348021110001"),
    mkUser("Tolu", "Martins", "tolu@koraapparel.com", "+2348021110002"),
    mkUser("Yusuf", "Bello", "yusuf@koraapparel.com", "+2348021110003"),
  ]);

  const business = await db.business.create({
    data: {
      name: "Kora Apparel Ltd", slug: SLUG, registrationNumber: "RC-1849201", businessType: "RETAIL",
      country: "NG", currency: "NGN", timezone: "Africa/Lagos", taxName: "VAT", taxRate: "7.50", taxInclusive: false,
      brandName: null, receiptFooter: "Thank you for shopping with Kora Apparel.", onboardingDoneAt: at(DAYS, 10),
    },
  });
  const businessId = business.id;
  await db.subscription.create({ data: { businessId, plan: "UNLIMITED", status: "ACTIVE", currentPeriodEnd: new Date(Date.now() + 365 * 86_400_000) } });

  const [vi, ikeja, abuja] = await Promise.all([
    db.branch.create({ data: { businessId, name: "Lagos Main Showroom", code: "LOS-VI", city: "Victoria Island", state: "Lagos", isHeadquarters: true } }),
    db.branch.create({ data: { businessId, name: "Ikeja City Mall Branch", code: "LOS-IKJ", city: "Ikeja", state: "Lagos" } }),
    db.branch.create({ data: { businessId, name: "Abuja Hub", code: "ABJ-WUS", city: "Wuse II", state: "Abuja (FCT)" } }),
  ]);
  const branches = [vi, ikeja, abuja] as const;
  const branchShare = [0.55, 0.3, 0.15];

  const memberships = await Promise.all([
    db.membership.create({ data: { userId: adaeze.id, businessId, role: "OWNER" } }),
    db.membership.create({ data: { userId: chidi.id, businessId, role: "MANAGER" } }),
    db.membership.create({ data: { userId: tolu.id, businessId, role: "CASHIER" } }),
    db.membership.create({ data: { userId: yusuf.id, businessId, role: "FINANCE" } }),
  ]);
  await db.membershipBranch.create({ data: { membershipId: memberships[2].id, branchId: vi.id, businessId } });

  await db.invitation.createMany({
    data: [
      { businessId, email: "tolu@koraapparel.com", role: "CASHIER", branchId: ikeja.id, tokenHash: randomUUID(), status: "ACCEPTED", invitedById: adaeze.id, expiresAt: at(-7, 9), acceptedAt: at(1, 11), createdAt: at(DAYS - 2, 9) },
      { businessId, email: "teammate@koraapparel.com", role: "FINANCE", tokenHash: randomUUID(), status: "PENDING", invitedById: adaeze.id, expiresAt: at(-7, 9) },
    ],
  });

  // onboarding checklist: first three done, rest outstanding (Container-5 design)
  const tasks = ["BUSINESS_PROFILE", "BRANCH_AND_STAFF", "INITIAL_INVENTORY", "BANK_ACCOUNT", "KYC_VERIFICATION", "TEST_PAYMENT"] as const;
  await db.onboardingTask.createMany({ data: tasks.map((key, i) => ({ businessId, key, completedAt: i < 3 ? at(DAYS, 10) : null })) });

  // ── catalogue ──
  const categoryRows = CATS.map((c) => ({ id: randomUUID(), businessId, name: c.name, slug: c.slug }));
  await db.category.createMany({ data: categoryRows });
  const catId = Object.fromEntries(categoryRows.map((c) => [c.slug, c.id]));
  const supplierRows = SUPPLIERS.map((name) => ({ id: randomUUID(), businessId, name, contactName: null, phone: null }));
  await db.supplier.createMany({ data: supplierRows });
  const supId = Object.fromEntries(supplierRows.map((s) => [s.name, s.id]));

  const { products, variants } = buildCatalogue();

  // Choose which variants are "low" and "out" so the dashboard shows 12 low-stock (incl. the Adire shirt)
  // and 3 out-of-stock (incl. the chino) across the catalogue.
  const generated = variants.filter((v) => !v.hero && v.minStock >= 3);
  const specialLow = new Set<string>(); const specialOut = new Set<string>();
  while (specialLow.size < 11) specialLow.add(pick(generated).id);
  while (specialOut.size < 2) { const v = pick(generated); if (!specialLow.has(v.id)) specialOut.add(v.id); }

  // Base quantities, then scale non-special ones so inventory value at cost approximates the target.
  const rand = new Map(variants.map((v) => [v.id, rnd()]));
  const isSpecial = (v: VariantSeed) => v.hero || specialLow.has(v.id) || specialOut.has(v.id);
  for (const v of variants) {
    if (v.hero) continue;
    if (specialOut.has(v.id)) v.finalQty = 0;
    else if (specialLow.has(v.id)) v.finalQty = Math.max(1, Math.floor(v.minStock * 0.5));
  }
  const fixedValue = variants.filter(isSpecial).reduce((s, v) => s + v.cost * v.finalQty, 0);
  const flexible = variants.filter((v) => !isSpecial(v));
  const baseValue = flexible.reduce((s, v) => s + v.cost * (v.minStock + 1), 0);
  const varValue = flexible.reduce((s, v) => s + v.cost * rand.get(v.id)! * 100, 0);
  const k = Math.max(0, (TARGET_INVENTORY_COST - fixedValue - baseValue) / varValue);
  for (const v of flexible) v.finalQty = v.minStock + 1 + Math.round(rand.get(v.id)! * 100 * k);

  await insertMany(products, (b) => db.product.createMany({
    data: b.map((p) => ({
      id: p.id, businessId, name: p.name, description: p.description, categoryId: catId[p.categorySlug]!, supplierId: supId[p.supplierName]!,
    })),
  }));
  await insertMany(variants, (b) => db.productVariant.createMany({
    data: b.map((v) => ({
      id: v.id, businessId, productId: v.productId, name: v.variantName, sku: v.sku, barcode: v.barcode,
      costPrice: fromMinor(toMinor(v.cost)), sellingPrice: fromMinor(toMinor(v.price)), minStock: v.minStock, isDefault: true,
    })),
  }));

  // ── customers ──
  const customerRows = Array.from({ length: 2418 }, (_, i) => {
    const first = pick(FIRST); const last = pick(LAST);
    return {
      id: randomUUID(), businessId, name: `${first} ${last}`, city: pick(AREAS),
      phone: `+23480${int(10000000, 99999999)}`, email: i % 3 === 0 ? `${first}.${last}${i}@example.ng`.toLowerCase() : null,
    };
  });
  await insertMany(customerRows, (b) => db.customer.createMany({ data: b }));

  // ── orders (and the stock movements they cause) ──
  const taxRate = 7.5;
  const weightTotal = variants.reduce((s, v) => s + v.weight, 0);
  const orderRows: Prisma.OrderCreateManyInput[] = [];
  const itemRows: Prisma.OrderItemCreateManyInput[] = [];
  const paymentRows: Prisma.PaymentCreateManyInput[] = [];
  type Move = { branchId: string; variantId: string; type: "SALE" | "PURCHASE" | "ADJUSTMENT"; delta: number; at: Date; reason?: string; refType?: string; refId?: string; unitCost?: number; by: string };
  const moves: Move[] = [];
  const sold = new Map<string, number>(); // `${branch}|${variant}` -> units sold

  const cashiers = [tolu.id, tolu.id, chidi.id, adaeze.id];
  let receiptN = 0;
  let paymentN = 0;
  const pendingTarget = 19;
  const pendingOrderIdx = new Set<number>();

  for (let d = DAYS - 1; d >= 0; d--) {
    const dow = new Date(startOfToday.getTime() - d * dayMs).getDay();
    const factor = dow === 6 ? 1.15 : dow === 0 ? 0.6 : 1;
    let count = Math.round(ORDERS_PER_DAY * factor * (0.88 + rnd() * 0.24));
    if (d === 0) count = 84; // today is partial
    for (let i = 0; i < count; i++) {
      const hour = d === 0 ? int(8, Math.min(now.getHours(), 20) || 9) : int(8, 20);
      const when = at(d, hour, int(0, 59));
      if (d === 0 && when > now) when.setTime(now.getTime() - int(1, 600) * 60_000);
      const branchIdx = weighted([0, 1, 2], (x) => branchShare[x]!, 1);
      const branch = branches[branchIdx]!;
      const lineCount = weighted([1, 2, 3], (n) => (n === 1 ? 0.8 : n === 2 ? 0.17 : 0.03), 1);
      const chosen = new Map<string, number>();
      for (let l = 0; l < lineCount; l++) {
        const v = weighted(variants, (x) => x.weight, weightTotal);
        chosen.set(v.id, (chosen.get(v.id) ?? 0) + (rnd() < 0.9 ? 1 : 2));
      }
      const lines = [...chosen].map(([id, qty]) => ({ v: variants.find((x) => x.id === id)!, qty }));
      const discount = rnd() < 0.08 ? ({ type: "PERCENT", value: pick([5, 10]) } as const) : ({ type: "NONE" } as const);
      const totals = calcTotals({
        lines: lines.map((l) => ({ unitPrice: toMinor(l.v.price), quantity: l.qty, taxable: true })),
        discount, taxRate, taxInclusive: false,
      });
      const orderId = randomUUID();
      const idx = orderRows.length;
      const isPending = d <= 1 && pendingOrderIdx.size < pendingTarget && rnd() < 0.2;
      if (isPending) pendingOrderIdx.add(idx);
      receiptN++;

      orderRows.push({
        id: orderId, businessId, branchId: branch.id, receiptNumber: `RCT-${String(receiptN).padStart(6, "0")}`,
        customerId: rnd() < 0.65 ? pick(customerRows).id : null, cashierId: pick(cashiers),
        status: isPending ? "PENDING" : "COMPLETED", paymentStatus: isPending ? "UNPAID" : "PAID",
        subtotal: fromMinor(totals.subtotal), discountType: discount.type, discountValue: discount.type === "PERCENT" ? discount.value.toFixed(2) : "0",
        discountAmount: fromMinor(totals.discountAmount), taxRate: taxRate.toFixed(2), taxAmount: fromMinor(totals.taxAmount), total: fromMinor(totals.total),
        amountPaid: isPending ? "0" : fromMinor(totals.total), changeDue: "0", createdAt: when, completedAt: isPending ? null : when,
      });

      // Allocate discount and tax across lines so line totals add up to the order total.
      let discLeft = totals.discountAmount; let taxLeft = totals.taxAmount;
      lines.forEach((l, li) => {
        const gross = toMinor(l.v.price) * l.qty;
        const last = li === lines.length - 1;
        const ld = last ? discLeft : Math.round((totals.discountAmount * gross) / totals.subtotal);
        const net = gross - ld;
        const netTotal = totals.subtotal - totals.discountAmount;
        const lt = last ? taxLeft : Math.round((totals.taxAmount * net) / netTotal);
        discLeft -= ld; taxLeft -= lt;
        itemRows.push({
          id: randomUUID(), orderId, businessId, variantId: l.v.id, productName: l.v.productName, variantName: l.v.variantName, sku: l.v.sku,
          quantity: l.qty, unitPrice: fromMinor(toMinor(l.v.price)), unitCost: fromMinor(toMinor(l.v.cost)),
          discountAmount: fromMinor(ld), taxAmount: fromMinor(lt), lineTotal: fromMinor(net + lt),
        });
        if (!isPending) {
          moves.push({ branchId: branch.id, variantId: l.v.id, type: "SALE", delta: -l.qty, at: when, refType: "order", refId: orderId, by: tolu.id });
          const key = `${branch.id}|${l.v.id}`;
          sold.set(key, (sold.get(key) ?? 0) + l.qty);
        }
      });

      // Payments: mostly one, sometimes split; a few card retries leave a failed attempt behind.
      const mkPay = (amount: number, method: "CASH" | "TRANSFER" | "CARD" | "OTHER", status: "SETTLED" | "FAILED" | "PENDING", offsetMin: number) => {
        paymentN++;
        paymentRows.push({
          id: randomUUID(), businessId, orderId, reference: `PAY-${paymentN}`, method, amount: fromMinor(amount), status,
          provider: "simulated", isSimulated: true,
          cardLast4: method === "CARD" ? String(int(1000, 9999)) : null, cardBrand: method === "CARD" ? pick(["Visa", "Mastercard", "Verve"]) : null,
          paidAt: status === "SETTLED" ? new Date(when.getTime() + offsetMin * 60_000) : null, createdAt: new Date(when.getTime() + offsetMin * 60_000),
        });
      };
      const method = weighted(["TRANSFER", "CARD", "CASH", "OTHER"] as const, (m) => ({ TRANSFER: 0.54, CARD: 0.28, CASH: 0.12, OTHER: 0.06 })[m], 1);
      if (isPending) {
        if (rnd() < 0.3) mkPay(totals.total, "CARD", "FAILED", 1);
      } else if (rnd() < 0.05 && totals.total > 20_000_00) {
        const first = Math.round(totals.total / 2 / 100) * 100;
        mkPay(first, "CASH", "SETTLED", 1); mkPay(totals.total - first, "TRANSFER", "SETTLED", 2);
      } else {
        if (method === "CARD" && rnd() < 0.05) mkPay(totals.total, "CARD", "FAILED", 1);
        mkPay(totals.total, method, "SETTLED", 2);
      }
    }
  }

  // Re-number payment references so the newest reads like the design (TXN-904xx).
  const refBase = 90_421 - paymentRows.length;
  paymentRows.forEach((p, i) => { p.reference = `TXN-${refBase + i + 1}`; });

  // Restock and write-off events (kept small so opening stock never goes negative).
  const soldEntries = [...sold].filter(([, q]) => q >= 8);
  const restocked = new Map<string, number>(); // never restock more than was sold, so opening stock stays >= 0
  for (let i = 0; i < 40 && soldEntries.length; i++) {
    const [key, q] = pick(soldEntries); const [branchId, variantId] = key.split("|") as [string, string];
    const v = variants.find((x) => x.id === variantId)!;
    const qty = Math.min(q - (restocked.get(key) ?? 0), int(10, 40));
    if (qty <= 0) continue;
    restocked.set(key, (restocked.get(key) ?? 0) + qty);
    moves.push({ branchId, variantId, type: "PURCHASE", delta: qty, at: at(int(5, 50), int(9, 11)), reason: "Supplier delivery", unitCost: v.cost, by: chidi.id });
  }
  for (let i = 0; i < 15 && soldEntries.length; i++) {
    const [key] = pick(soldEntries); const [branchId, variantId] = key.split("|") as [string, string];
    moves.push({ branchId, variantId, type: "ADJUSTMENT", delta: -int(1, 2), at: at(int(2, 40), int(14, 17)), reason: pick(["Damaged in transit", "Stock count correction", "Display sample"]), by: chidi.id });
  }

  // Final stock per branch for each variant.
  const final = new Map<string, number>();
  for (const v of variants) {
    if (v.hero) { final.set(`${vi.id}|${v.id}`, v.finalQty); continue; }
    const vq = Math.max(0, Math.ceil(v.finalQty * 0.55));
    const ik = Math.min(v.finalQty - vq, Math.round(v.finalQty * 0.3));
    final.set(`${vi.id}|${v.id}`, vq); final.set(`${ikeja.id}|${v.id}`, ik); final.set(`${abuja.id}|${v.id}`, v.finalQty - vq - ik);
  }

  // Opening stock = final - sum(deltas); then replay in time order to get quantityAfter.
  const byKey = new Map<string, Move[]>();
  for (const m of moves) { const key = `${m.branchId}|${m.variantId}`; (byKey.get(key) ?? byKey.set(key, []).get(key)!).push(m); }
  const allKeys = new Set([...final.keys(), ...byKey.keys()]);
  const openingAt = at(DAYS, 7);
  const levelRows: { id: string; businessId: string; branchId: string; variantId: string; quantity: number }[] = [];
  const movementRows: Prisma.StockMovementCreateManyInput[] = [];
  for (const key of allKeys) {
    const [branchId, variantId] = key.split("|") as [string, string];
    const list = (byKey.get(key) ?? []).sort((a, b) => a.at.getTime() - b.at.getTime());
    const fin = final.get(key) ?? 0;
    const opening = fin - list.reduce((s, m) => s + m.delta, 0);
    if (opening < 0) throw new Error(`Negative opening stock for ${key}`);
    const v = variants.find((x) => x.id === variantId)!;
    let running = opening;
    if (opening > 0) movementRows.push({ businessId, branchId, variantId, type: "OPENING", quantityDelta: opening, quantityAfter: opening, unitCost: fromMinor(toMinor(v.cost)), reason: "Opening stock", createdAt: openingAt, createdById: adaeze.id });
    for (const m of list) {
      running += m.delta;
      movementRows.push({
        businessId, branchId, variantId, type: m.type, quantityDelta: m.delta, quantityAfter: running,
        unitCost: m.unitCost ? fromMinor(toMinor(m.unitCost)) : null, reason: m.reason ?? null, referenceType: m.refType ?? null, referenceId: m.refId ?? null,
        createdAt: m.at, createdById: m.by,
      });
    }
    if (running !== fin) throw new Error(`Ledger mismatch for ${key}`);
    if (fin !== 0 || opening !== 0 || list.length) levelRows.push({ id: randomUUID(), businessId, branchId, variantId, quantity: fin });
  }

  console.log(`Writing ${orderRows.length} orders, ${itemRows.length} lines, ${paymentRows.length} payments, ${movementRows.length} stock movements…`);
  await insertMany(orderRows, (b) => db.order.createMany({ data: b }));
  await insertMany(itemRows, (b) => db.orderItem.createMany({ data: b }));
  await insertMany(paymentRows, (b) => db.payment.createMany({ data: b }));
  await insertMany(levelRows, (b) => db.stockLevel.createMany({ data: b }));
  await insertMany(movementRows, (b) => db.stockMovement.createMany({ data: b }));
  await db.documentSequence.createMany({
    data: [{ businessId, key: "receipt", value: receiptN }, { businessId, key: "payment", value: 90_421 }, { businessId, key: "purchase_order", value: 884 }],
  });

  // ── expenses: the last 30 days total TARGET_30D_EXPENSES; the 30 days before are slightly lower ──
  const expenseKinds = [
    { category: "Stock purchases", w: 0.55 }, { category: "Logistics", w: 0.15 }, { category: "Payroll", w: 0.22 }, { category: "Rent & utilities", w: 0.08 },
  ];
  const expenseRows: Prisma.ExpenseCreateManyInput[] = [];
  for (const [from, to, target] of [[0, 29, TARGET_30D_EXPENSES], [30, 59, Math.round(TARGET_30D_EXPENSES * 0.92)]] as const) {
    const rows: { category: string; weight: number; day: number }[] = [];
    for (let day = from; day <= to; day++) for (const kind of expenseKinds) if (rnd() < (kind.category === "Payroll" ? 0.1 : 0.45)) rows.push({ category: kind.category, weight: kind.w * (0.5 + rnd()), day });
    const totalWeight = rows.reduce((s, r) => s + r.weight, 0);
    let left = toMinor(target);
    rows.forEach((r, i) => {
      const amt = i === rows.length - 1 ? left : Math.round(((toMinor(target) * r.weight) / totalWeight) / 100) * 100;
      left -= amt;
      expenseRows.push({
        id: randomUUID(), businessId, branchId: pick(branches).id, category: r.category, description: `${r.category} – ${at(r.day, 12).toLocaleDateString("en-NG", { day: "numeric", month: "short" })}`,
        amount: fromMinor(amt), paymentMethod: "TRANSFER", incurredOn: at(r.day, 12), createdById: yusuf.id,
      });
    });
  }
  await insertMany(expenseRows, (b) => db.expense.createMany({ data: b }));

  // ── purchasing, payouts, activity ──
  const kano = supplierRows.find((s) => s.name === "Kano Textiles Ltd")!;
  const aba = supplierRows.find((s) => s.name === "Aba Leather Guild")!;
  const po882 = await db.purchaseOrder.create({
    data: { businessId, reference: "PO-882", branchId: vi.id, supplierId: kano.id, status: "SENT", createdById: chidi.id, approvedById: yusuf.id, createdAt: minutesAgo(120), expectedOn: at(-5, 0) },
  });
  const po883 = await db.purchaseOrder.create({
    data: { businessId, reference: "PO-883", branchId: ikeja.id, supplierId: aba.id, status: "DRAFT", createdById: chidi.id },
  });
  await db.purchaseOrderItem.createMany({
    data: [
      { purchaseOrderId: po882.id, businessId, variantId: variants[0]!.id, quantity: 120, unitCost: "17100.00" },
      { purchaseOrderId: po882.id, businessId, variantId: variants[2]!.id, quantity: 80, unitCost: "22100.00" },
      { purchaseOrderId: po883.id, businessId, variantId: variants[1]!.id, quantity: 60, unitCost: "13200.00" },
    ],
  });

  const zenith = await db.bankAccount.create({ data: { businessId, bankName: "Zenith Bank", accountName: "Kora Apparel Ltd", accountLast4: "7734", isDefault: true } });
  await db.payout.createMany({
    data: [
      { businessId, bankAccountId: zenith.id, reference: "PYT-1041", amount: "4200000.00", status: "SETTLED", requestedById: adaeze.id, createdAt: minutesAgo(30), settledAt: minutesAgo(14) },
      { businessId, bankAccountId: zenith.id, reference: "PYT-1042", amount: "1850000.00", status: "PENDING", requestedById: yusuf.id, createdAt: minutesAgo(200) },
      { businessId, bankAccountId: zenith.id, reference: "PYT-1043", amount: "960000.00", status: "PENDING", requestedById: yusuf.id, createdAt: minutesAgo(260) },
    ],
  });

  await db.auditLog.createMany({
    data: [
      { businessId, action: "payout.settled", entityType: "payout", metadata: { amount: 4_200_000, bank: "Zenith Bank", note: "Automated daily sweep" }, createdAt: minutesAgo(14) },
      { businessId, action: "stock.low_alert", entityType: "product_variant", entityId: variants[0]!.id, metadata: { product: "Adire Linen Shirt", left: 6, branch: vi.name }, createdAt: minutesAgo(42) },
      { businessId, actorId: chidi.id, action: "purchase_order.sent", entityType: "purchase_order", entityId: po882.id, metadata: { reference: "PO-882", supplier: "Kano Textiles", approvedBy: "Yusuf Bello" }, createdAt: minutesAgo(120) },
      { businessId, actorId: tolu.id, action: "invitation.accepted", entityType: "invitation", metadata: { name: "Tolu Martins", role: "Cashier", branch: ikeja.name }, createdAt: at(1, 11) },
    ],
  });
  await db.notification.createMany({
    data: [
      { businessId, userId: adaeze.id, type: "stock.low", title: "12 products are below their minimum stock", createdAt: minutesAgo(42) },
      { businessId, userId: adaeze.id, type: "payout.settled", title: "₦4,200,000 payout settled to Zenith Bank", createdAt: minutesAgo(14) },
    ],
  });

  // ── report ──
  const since = new Date(now.getTime() - 30 * dayMs);
  const sales30 = orderRows.filter((o) => (o.createdAt as Date) >= since && o.status === "COMPLETED").reduce((s, o) => s + toMinor(o.total as string), 0);
  const invCost = variants.reduce((s, v) => s + v.cost * [...final].filter(([k]) => k.endsWith(`|${v.id}`)).reduce((a, [, q]) => a + q, 0), 0);
  const lowCount = variants.filter((v) => { const q = [...final].filter(([k]) => k.endsWith(`|${v.id}`)).reduce((a, [, x]) => a + x, 0); return q > 0 && q < v.minStock; }).length;
  const outCount = variants.filter((v) => [...final].filter(([k]) => k.endsWith(`|${v.id}`)).reduce((a, [, x]) => a + x, 0) === 0).length;
  const fmt = (m: number) => `₦${Math.round(m / 100).toLocaleString("en-NG")}`;
  console.log(`\nSeeded "${business.name}"
  products ${products.length} · variants ${variants.length} · customers ${customerRows.length}
  orders ${orderRows.length} (${pendingOrderIdx.size} pending) · payments ${paymentRows.length}
  30-day completed sales ${fmt(sales30)}   inventory value at cost ${fmt(invCost * 100)}
  low-stock ${lowCount} · out-of-stock ${outCount}
\nSign in (development only):  adaeze@koraapparel.com / ${DEMO_PASSWORD}`);
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => db.$disconnect());
