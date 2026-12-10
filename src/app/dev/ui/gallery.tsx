"use client";
import * as React from "react";
import { z } from "zod";
import { ArrowRight, Download, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import { Avatar } from "@/components/ui/avatar";
import { AlertBanner } from "@/components/ui/alert-banner";
import { EmptyState } from "@/components/ui/empty-state";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, DialogClose } from "@/components/ui/dialog";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger, SheetClose } from "@/components/ui/sheet";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { SearchInput } from "@/components/ui/search-input";
import { Skeleton } from "@/components/ui/skeleton";
import { useZodForm } from "@/lib/use-zod-form";
import { email, moneyString, password } from "@/server/validation/common";

const demoSchema = z.object({
  businessName: z.string().trim().min(2, "Enter your registered business name"),
  email,
  price: moneyString,
  password,
  terms: z.literal(true, { errorMap: () => ({ message: "You must accept the terms" }) }),
});

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="font-display text-base font-medium">{title}</h2>
      <div className="rounded-xl border bg-card p-5">{children}</div>
    </section>
  );
}

function FormDemo() {
  const [submitted, setSubmitted] = React.useState<string | null>(null);
  const { register, handleSubmit, setValue, watch, formState: { errors, isSubmitting } } = useZodForm(demoSchema, {
    defaultValues: { businessName: "", email: "", price: "", password: "" },
  });
  return (
    <form
      className="grid max-w-xl grid-cols-2 gap-4"
      onSubmit={handleSubmit(async (v) => { await new Promise((r) => setTimeout(r, 400)); setSubmitted(`Valid: ${v.businessName} · ${v.email} · ₦${v.price}`); })}
      noValidate
    >
      <Field label="Registered business name" htmlFor="bn" error={errors.businessName?.message} className="col-span-2">
        <Input id="bn" aria-invalid={!!errors.businessName} {...register("businessName")} />
      </Field>
      <Field label="Work email" htmlFor="em" error={errors.email?.message}>
        <Input id="em" type="email" aria-invalid={!!errors.email} {...register("email")} />
      </Field>
      <Field label="Unit price (₦)" htmlFor="pr" error={errors.price?.message} hint="Digits, up to 2 decimals">
        <Input id="pr" inputMode="decimal" aria-invalid={!!errors.price} {...register("price")} />
      </Field>
      <Field label="Password" htmlFor="pw" error={errors.password?.message} className="col-span-2">
        <Input id="pw" type="password" placeholder="Minimum 8 characters" aria-invalid={!!errors.password} {...register("password")} />
      </Field>
      <div className="col-span-2 space-y-1.5">
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          <Checkbox checked={watch("terms") === true} onCheckedChange={(c) => setValue("terms", (c === true) as true, { shouldValidate: true })} />
          I agree to the Terms of Service and Privacy Policy.
        </label>
        {errors.terms?.message ? <p role="alert" className="text-xs text-danger-fg">{errors.terms.message}</p> : null}
      </div>
      <div className="col-span-2 flex items-center gap-3">
        <Button type="submit" size="lg" loading={isSubmitting}>Create account</Button>
        {submitted ? <span className="text-xs text-success-fg">{submitted}</span> : null}
      </div>
    </form>
  );
}

export function UiGallery() {
  const [range, setRange] = React.useState<"7D" | "30D" | "90D">("30D");
  const [discount, setDiscount] = React.useState<"none" | "5" | "10">("none");
  return (
    <TooltipProvider>
      <div className="mx-auto max-w-5xl space-y-8 px-8 py-10">
        <header>
          <h1 className="text-[28px] font-medium">Component gallery</h1>
          <p className="mt-1 text-[13px] text-muted-foreground">Development only. Every primitive the application screens are built from.</p>
        </header>

        <Section title="Buttons">
          <div className="flex flex-wrap items-center gap-3">
            <Button>Primary</Button>
            <Button variant="outline"><Download />Outline</Button>
            <Button variant="soft">Soft</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Delete</Button>
            <Button variant="link">Link</Button>
            <Button size="sm">Small</Button>
            <Button size="lg">Large <ArrowRight /></Button>
            <Button loading>Saving</Button>
            <Button disabled>Disabled</Button>
            <Button size="icon" variant="outline" aria-label="Add"><Plus /></Button>
          </div>
          <div className="mt-4"><Button size="xl" className="w-full max-w-md">Charge ₦56,438</Button></div>
        </Section>

        <Section title="Badges and status">
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge tone="success">+14.2%</Badge><Badge tone="neutral">30d</Badge><Badge tone="warning">Reorder</Badge>
            <Badge tone="brand">Headquarters</Badge>
            <Badge tone="success" dot>Settled</Badge><Badge tone="warning" dot>Pending</Badge><Badge tone="danger" dot>Failed</Badge>
            <Badge tone="warning">Low stock</Badge><Badge tone="success">In stock</Badge><Badge tone="danger">Out of stock</Badge>
          </div>
        </Section>

        <Section title="Cards and KPIs">
          <div className="grid grid-cols-3 gap-4">
            <StatCard label="Gross volume" value="₦48,920,400" hint="vs. ₦42,837,100 prior 30d" badge={{ text: "+14.2%" }} />
            <StatCard size="md" label="Out-of-stock alerts" value="3 items" valueTone="danger" hint="Immediate restock needed" />
            <Card>
              <CardHeader><div><CardTitle>Payment channels</CardTitle><CardDescription>Share of gross volume (30d)</CardDescription></div></CardHeader>
              <CardContent className="space-y-3">
                {[["Bank transfer", 54], ["Card payments", 28], ["Cash", 12]].map(([l, v]) => (
                  <div key={l as string}><div className="mb-1 flex justify-between text-xs"><span>{l}</span><span className="font-medium">{v}%</span></div><Progress value={v as number} /></div>
                ))}
              </CardContent>
            </Card>
          </div>
        </Section>

        <Section title="Controls">
          <div className="grid grid-cols-2 gap-6">
            <div className="space-y-4">
              <div><SegmentedControl label="Range" value={range} onChange={setRange} options={[{ value: "7D", label: "7D" }, { value: "30D", label: "30D" }, { value: "90D", label: "90D" }]} /></div>
              <div><SegmentedControl label="Discount" size="sm" value={discount} onChange={setDiscount} options={[{ value: "none", label: "None" }, { value: "5", label: "5%" }, { value: "10", label: "10%" }]} /></div>
              <SearchInput shortcut="⌘K" placeholder="Search products..." />
              <Select defaultValue="ngn">
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="ngn">NGN (₦) — Nigerian Naira</SelectItem><SelectItem value="usd">USD ($) — US Dollar</SelectItem><SelectItem value="ghs">GHS (₵) — Ghanaian Cedi</SelectItem></SelectContent>
              </Select>
            </div>
            <div className="space-y-4">
              <label className="flex items-center gap-2 text-[13px]"><Checkbox defaultChecked /> Keep me signed in for 30 days</label>
              <label className="flex items-center gap-3 text-[13px]"><Switch defaultChecked /> Email receipts to customers</label>
              <div className="flex items-center gap-3"><Avatar name="Kora Apparel Ltd" /><Avatar name="Tolu Martins" size={40} /></div>
              <Textarea placeholder="Tell us about your stores..." />
            </div>
          </div>
        </Section>

        <Section title="Tabs, menu, tooltip">
          <Tabs defaultValue="a">
            <TabsList><TabsTrigger value="a">Product Catalog</TabsTrigger><TabsTrigger value="b">Stock History</TabsTrigger><TabsTrigger value="c">Branch Transfers</TabsTrigger></TabsList>
            <TabsContent value="a" className="pt-4 text-[13px] text-muted-foreground">Catalogue content.</TabsContent>
            <TabsContent value="b" className="pt-4 text-[13px] text-muted-foreground">Stock movements.</TabsContent>
            <TabsContent value="c" className="pt-4 text-[13px] text-muted-foreground">Transfers between branches.</TabsContent>
          </Tabs>
          <div className="mt-4 flex gap-3">
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="outline">Row actions</Button></DropdownMenuTrigger>
              <DropdownMenuContent><DropdownMenuItem>Edit product</DropdownMenuItem><DropdownMenuItem>Adjust stock</DropdownMenuItem><DropdownMenuItem destructive>Delete</DropdownMenuItem></DropdownMenuContent>
            </DropdownMenu>
            <Tooltip><TooltipTrigger asChild><Button variant="outline">Hover me</Button></TooltipTrigger><TooltipContent>Tooltips explain icon-only buttons</TooltipContent></Tooltip>
          </div>
        </Section>

        <Section title="Banners, empty and loading states">
          <div className="space-y-3">
            <AlertBanner action={<Button variant="outline" size="sm">Show low & out of stock</Button>}>12 products are below minimum stock threshold.</AlertBanner>
            <AlertBanner tone="danger">Payment failed. Nothing was charged.</AlertBanner>
            <AlertBanner tone="success">Stock adjustment saved.</AlertBanner>
            <div className="rounded-xl border"><EmptyState icon={<Plus />} title="No products yet" description="Add your first product or import a CSV to get started." action={<Button size="sm">Add product</Button>} /></div>
            <div className="flex gap-3"><Skeleton className="h-10 w-40" /><Skeleton className="h-10 w-64" /></div>
          </div>
        </Section>

        <Section title="Modal and drawer">
          <div className="flex gap-3">
            <Dialog>
              <DialogTrigger asChild><Button variant="outline">Open modal</Button></DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Delete product?</DialogTitle><DialogDescription>Adire Linen Shirt will be archived. Past orders keep their receipts.</DialogDescription></DialogHeader>
                <DialogFooter><DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose><DialogClose asChild><Button variant="danger">Delete</Button></DialogClose></DialogFooter>
              </DialogContent>
            </Dialog>
            <Sheet>
              <SheetTrigger asChild><Button>Open drawer</Button></SheetTrigger>
              <SheetContent>
                <SheetHeader><SheetTitle>Add product</SheetTitle><SheetDescription>Details, pricing and stock thresholds.</SheetDescription></SheetHeader>
                <SheetBody className="space-y-4"><Field label="Product name"><Input placeholder="Adire Linen Shirt" /></Field><Field label="SKU"><Input placeholder="KRA-104" /></Field></SheetBody>
                <SheetFooter><SheetClose asChild><Button variant="outline">Cancel</Button></SheetClose><Button>Save product</Button></SheetFooter>
              </SheetContent>
            </Sheet>
          </div>
        </Section>

        <Section title="Form with Zod validation (React Hook Form)"><FormDemo /></Section>
      </div>
    </TooltipProvider>
  );
}
