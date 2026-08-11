"use client";

import { useCallback, useEffect, useState } from "react";
import { KeyRound } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { PageHeader, Pager } from "../_ui/ui";
import { CrmList, type CrmRow } from "../_ui/CrmList";
import { CrmModal, CrmField, CrmInput, CrmSelect } from "../_ui/CrmModal";
import { MembershipGrants } from "./MembershipGrants";

interface AccessGrant {
  id: string;
  userId: string;
  courseId: string | null;
  productId: string | null;
  grantedBy: string;
  grantedAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
  user?: { displayName: string | null; email: string | null };
  course?: { title: string } | null;
  product?: { title: string } | null;
}

const COLUMNS = [
  { key: "user", label: "User", w: "2fr" },
  { key: "course", label: "Course", w: "1.4fr" },
  { key: "product", label: "Product", w: "1.4fr" },
  { key: "by", label: "Granted by", w: "1fr" },
  { key: "date", label: "Date", w: "1fr" },
  { key: "status", label: "Status", w: "0.9fr" },
  { key: "actions", label: "", w: "90px", align: "right" as const },
];

function initialOf(name: string): string {
  return (name.charAt(0) || "?").toUpperCase();
}

export default function AdminAccessPage() {
  const { toast } = useToast();
  const [grants, setGrants] = useState<AccessGrant[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [confirmAction, setConfirmAction] = useState<{ title: string; message: string; onConfirm: () => void } | null>(null);

  // Grant form
  const [showGrant, setShowGrant] = useState(false);
  const [identifier, setIdentifier] = useState("");
  const [courseId, setCourseId] = useState("");
  const [productId, setProductId] = useState("");
  const [granting, setGranting] = useState(false);
  const [grantError, setGrantError] = useState<string | null>(null);

  // Available courses and products for dropdowns
  const [courses, setCourses] = useState<{ id: string; title: string; slug: string }[]>([]);
  const [products, setProducts] = useState<{ id: string; title: string }[]>([]);

  const fetchGrants = useCallback(
    async (p: number) => {
      setLoading(true);
      try {
        const res = await fetch(`/api/admin/access?page=${p}&limit=20`);
        if (res.ok) {
          const data = await res.json();
          setGrants(data.grants);
          setTotalPages(data.pagination.totalPages);
        } else {
          toast("Failed to load access grants", "error");
        }
      } catch {
        toast("Failed to load access grants", "error");
      } finally {
        setLoading(false);
      }
    },
    [toast],
  );

  useEffect(() => {
    fetchGrants(page);
  }, [page, fetchGrants]);

  // Fetch courses and products for dropdowns
  useEffect(() => {
    Promise.all([
      fetch("/api/courses").then((r) => r.json()),
      fetch("/api/admin/products").then((r) => r.json()),
    ]).then(([coursesData, productsData]) => {
      if (Array.isArray(coursesData)) setCourses(coursesData);
      if (Array.isArray(productsData)) setProducts(productsData);
    }).catch(() => {
      setGrantError("Failed to load courses or products");
    });
  }, []);

  async function handleGrant() {
    if (!identifier) {
      setGrantError("Enter a user ID, email, or username");
      return;
    }
    if (!courseId && !productId) {
      setGrantError("Select a course or product to grant access to");
      return;
    }

    setGranting(true);
    setGrantError(null);

    try {
      const res = await fetch("/api/admin/access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier,
          courseId: courseId || undefined,
          productId: productId || undefined,
          grantedBy: "manual",
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setIdentifier("");
      setCourseId("");
      setProductId("");
      setShowGrant(false);
      fetchGrants(page);
      toast(`Access granted to ${data.userName}`);
    } catch (e) {
      setGrantError(e instanceof Error ? e.message : "Failed to grant access");
    } finally {
      setGranting(false);
    }
  }

  function revokeGrant(id: string) {
    setConfirmAction({
      title: "Revoke Access",
      message: "This will revoke the user's access. They will no longer be able to use this course or product.",
      onConfirm: async () => {
        setConfirmAction(null);
        try {
          const res = await fetch(`/api/admin/access?id=${id}`, {
            method: "DELETE",
          });
          if (!res.ok) {
            toast("Failed to revoke access", "error");
            return;
          }
          fetchGrants(page);
          toast("Access revoked");
        } catch {
          toast("Failed to revoke access", "error");
        }
      },
    });
  }

  const rows: CrmRow[] = grants.map((grant) => {
    const name = grant.user?.displayName ?? "Unknown";
    return {
      id: grant.id,
      cells: [
        { k: "entity", init: initialOf(name), name, sub: grant.user?.email ?? undefined },
        { k: "text", text: grant.course?.title ?? (grant.courseId ? "Deleted course" : "—") },
        { k: "text", text: grant.product?.title ?? (grant.productId ? "Deleted product" : "—") },
        { k: "badge", text: grant.grantedBy },
        { k: "mono", text: new Date(grant.grantedAt).toLocaleDateString(), color: "var(--c-muted)" },
        grant.revokedAt
          ? { k: "status", label: "Revoked", tone: "crit" }
          : { k: "status", label: "Active", tone: "ok" },
        {
          k: "node",
          node: grant.revokedAt ? (
            <span />
          ) : (
            <span style={{ display: "flex", justifyContent: "flex-end" }}>
              <button type="button" className="cos-btn ghost" onClick={() => revokeGrant(grant.id)}>
                Revoke
              </button>
            </span>
          ),
        },
      ],
    };
  });

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<KeyRound className="h-[18px] w-[18px]" aria-hidden="true" />}
        title="Access Control"
        sub="Memberships, trials and one-off course or product grants"
        actions={
          <button
            type="button"
            className="cos-btn primary"
            onClick={() => {
              setIdentifier("");
              setCourseId("");
              setProductId("");
              setGrantError(null);
              setShowGrant(true);
            }}
          >
            Grant access
          </button>
        }
      />

      {/* Membership tiers + card-required trials */}
      <MembershipGrants />

      {/* Grant single-course / single-product access */}
      <CrmModal
        open={showGrant}
        title="Grant course or product access"
        sub="For one-off access to a single course or product, without a full membership tier."
        onClose={() => setShowGrant(false)}
        onSubmit={handleGrant}
        submitLabel="Grant access"
        submitting={granting}
        error={grantError}
      >
        <div className="crmx-modal-grid">
          <CrmField label="User (email, username, or ID)" htmlFor="access-user" full>
            <CrmInput
              id="access-user"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="john@example.com"
              autoFocus
            />
          </CrmField>
          <CrmField label="Course" htmlFor="access-course">
            <CrmSelect
              id="access-course"
              value={courseId}
              onChange={(e) => { setCourseId(e.target.value); if (e.target.value) setProductId(""); }}
            >
              <option value="">None</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </CrmSelect>
          </CrmField>
          <CrmField label="Product" htmlFor="access-product">
            <CrmSelect
              id="access-product"
              value={productId}
              onChange={(e) => { setProductId(e.target.value); if (e.target.value) setCourseId(""); }}
            >
              <option value="">None</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.title}</option>
              ))}
            </CrmSelect>
          </CrmField>
        </div>
      </CrmModal>

      {/* Grants List */}
      <CrmList
        columns={COLUMNS}
        rows={rows}
        minWidth={820}
        empty={loading ? "Loading access grants…" : "No access grants yet."}
        footer={
          totalPages > 1 ? (
            <Pager
              text={`Page ${page} of ${totalPages}`}
              page={page}
              totalPages={totalPages}
              onPrev={() => setPage((p) => Math.max(1, p - 1))}
              onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
            />
          ) : undefined
        }
      />

      <ConfirmDialog
        open={!!confirmAction}
        title={confirmAction?.title ?? ""}
        message={confirmAction?.message ?? ""}
        confirmLabel="Revoke"
        variant="danger"
        onConfirm={() => confirmAction?.onConfirm()}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}

