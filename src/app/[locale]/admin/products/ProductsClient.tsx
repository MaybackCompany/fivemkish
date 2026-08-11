"use client";

import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Package, BookOpen, Layers, FileText, Award, MessageSquare } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { LoadingState } from "@/components/ui/LoadingState";
import { PageHeader } from "../_ui/ui";
import { CrmCards, type CardSpec } from "../_ui/CrmCards";
import { CrmModal, CrmField, CrmInput, CrmSelect, CrmTextarea } from "../_ui/CrmModal";

interface Product {
  id: string;
  title: string;
  slug: string;
  description: string;
  price: number;
  type: string;
  deliveryType: string;
  isActive: boolean;
  stripePriceId: string | null;
  createdAt: string;
  _count: { purchases: number };
}

function formatPrice(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

// Includes every type/delivery value present in live data so editing an
// existing product never silently rewrites an out-of-list value on save.
const PRODUCT_TYPES = ["course", "bundle", "resource", "certification", "consultation", "addon", "service"];
const DELIVERY_TYPES = ["instant", "email", "manual", "scheduled", "digital"];

function iconForType(type: string): ReactNode {
  const cls = "h-[18px] w-[18px]";
  switch (type) {
    case "course":
      return <BookOpen className={cls} aria-hidden="true" />;
    case "bundle":
      return <Layers className={cls} aria-hidden="true" />;
    case "resource":
      return <FileText className={cls} aria-hidden="true" />;
    case "certification":
      return <Award className={cls} aria-hidden="true" />;
    case "consultation":
      return <MessageSquare className={cls} aria-hidden="true" />;
    default:
      return <Package className={cls} aria-hidden="true" />;
  }
}

export default function AdminProductsPage() {
  const { toast } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<{ title: string; message: string; onConfirm: () => void } | null>(null);

  // Form state
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [type, setType] = useState("course");
  const [deliveryType, setDeliveryType] = useState("instant");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/products");
      if (!res.ok) throw new Error("Failed to load products");
      setProducts(await res.json());
    } catch {
      toast("Couldn't load products. Please try again.", "error");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  function resetForm() {
    setTitle("");
    setSlug("");
    setDescription("");
    setPrice("");
    setType("course");
    setDeliveryType("instant");
    setEditingId(null);
    setShowForm(false);
    setError(null);
  }

  function startEdit(product: Product) {
    setTitle(product.title);
    setSlug(product.slug);
    setDescription(product.description);
    setPrice((product.price / 100).toFixed(2));
    setType(product.type);
    setDeliveryType(product.deliveryType);
    setEditingId(product.id);
    setShowForm(true);
  }

  async function handleSubmit() {
    if (!title || !slug || !price) {
      setError("Title, slug, and price are required.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const priceInCents = Math.round(parseFloat(price) * 100);
      const body = { title, slug, description, price: priceInCents, type, deliveryType };

      const res = editingId
        ? await fetch("/api/admin/products", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: editingId, ...body }),
          })
        : await fetch("/api/admin/products", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Failed to save product");
      }

      resetForm();
      fetchProducts();
      toast(editingId ? "Product updated" : "Product created");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setSaving(false);
    }
  }

  function deleteProduct(id: string) {
    setConfirmAction({
      title: "Delete Product",
      message: "This will permanently delete this product. This cannot be undone.",
      onConfirm: async () => {
        await fetch(`/api/admin/products?id=${id}`, { method: "DELETE" });
        fetchProducts();
        setConfirmAction(null);
        toast("Product deleted");
      },
    });
  }

  async function toggleActive(product: Product) {
    await fetch("/api/admin/products", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: product.id, isActive: !product.isActive }),
    });
    fetchProducts();
    toast(product.isActive ? "Product deactivated" : "Product activated");
  }

  const items: CardSpec[] = products.map((product) => ({
    id: product.id,
    icon: iconForType(product.type),
    title: product.title,
    sub: product.type.charAt(0).toUpperCase() + product.type.slice(1),
    status: { label: product.isActive ? "Active" : "Inactive", tone: product.isActive ? "ok" : "default" },
    stats: [
      { label: "Price", value: formatPrice(product.price) },
      { label: "Sales", value: String(product._count.purchases) },
      { label: "Delivery", value: product.deliveryType },
    ],
    cta: { label: "Edit", onClick: () => startEdit(product) },
    footerExtra: (
      <>
        <button type="button" className="cos-btn xs ghost" onClick={() => toggleActive(product)}>
          {product.isActive ? "Deactivate" : "Activate"}
        </button>
        <button type="button" className="cos-btn xs danger" onClick={() => deleteProduct(product.id)}>
          Delete
        </button>
      </>
    ),
  }));

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<Package className="h-[18px] w-[18px]" aria-hidden="true" />}
        title="Products"
        sub={`${products.length} ${products.length === 1 ? "product" : "products"}`}
        actions={
          <button
            type="button"
            className="cos-btn primary"
            onClick={() => {
              resetForm();
              setShowForm(true);
            }}
          >
            New Product
          </button>
        }
      />

      {/* Create/Edit modal */}
      <CrmModal
        open={showForm}
        title={editingId ? "Edit product" : "New product"}
        sub={editingId ? "Update this store product" : "Add a new product to your store"}
        onClose={resetForm}
        onSubmit={handleSubmit}
        submitLabel={editingId ? "Save changes" : "Create product"}
        submitting={saving}
        error={error}
      >
        <div className="crmx-modal-grid">
          <CrmField label="Title" htmlFor="product-title" full>
            <CrmInput id="product-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="FiveM Scripting Masterclass" autoFocus />
          </CrmField>
          <CrmField label="Slug" htmlFor="product-slug">
            <CrmInput id="product-slug" value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="fivem-scripting-masterclass" />
          </CrmField>
          <CrmField label="Price (USD)" htmlFor="product-price">
            <CrmInput id="product-price" type="number" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="97.00" />
          </CrmField>
          <CrmField label="Type" htmlFor="product-type">
            <CrmSelect id="product-type" value={type} onChange={(e) => setType(e.target.value)}>
              {(PRODUCT_TYPES.includes(type) ? PRODUCT_TYPES : [type, ...PRODUCT_TYPES]).map((t) => (
                <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
              ))}
            </CrmSelect>
          </CrmField>
          <CrmField label="Delivery" htmlFor="product-delivery">
            <CrmSelect id="product-delivery" value={deliveryType} onChange={(e) => setDeliveryType(e.target.value)}>
              {(DELIVERY_TYPES.includes(deliveryType) ? DELIVERY_TYPES : [deliveryType, ...DELIVERY_TYPES]).map((t) => (
                <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
              ))}
            </CrmSelect>
          </CrmField>
          <CrmField label="Description" htmlFor="product-description" full>
            <CrmTextarea id="product-description" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="What's included…" />
          </CrmField>
        </div>
      </CrmModal>

      {/* Products List */}
      {loading ? (
        <LoadingState label="Loading products..." />
      ) : (
        <CrmCards items={items} empty="No products yet. Create your first product above." />
      )}

      <ConfirmDialog
        open={!!confirmAction}
        title={confirmAction?.title ?? ""}
        message={confirmAction?.message ?? ""}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={() => confirmAction?.onConfirm()}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}

