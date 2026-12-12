"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Download, Upload, UserPlus } from "lucide-react";
import {
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  DataTableSkeleton,
  Field,
  Input,
  Modal,
  PageHeader,
  Pagination,
  SearchField,
  Select,
  ToastBanner,
  type Column,
} from "@/components/ui";
import { formatJalaliDate, TENANT_ROLE_LABELS } from "@/lib/format";

interface MemberRow {
  membershipId: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: string;
  status: string;
  joinedAt: string;
}

const ROLE_OPTIONS = [
  { value: "all", label: "همه نقش‌ها" },
  { value: "org_owner", label: "مالک سازمان" },
  { value: "org_admin", label: "مدیر سازمان" },
  { value: "academic_manager", label: "مدیر آموزشی" },
  { value: "instructor", label: "استاد" },
  { value: "teaching_assistant", label: "دستیار استاد" },
  { value: "student", label: "دانشجو" },
  { value: "guest", label: "مهمان" },
];

const PAGE_SIZE = 12;

export default function UsersPage() {
  const [allUsers, setAllUsers] = useState<MemberRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const [openAdd, setOpenAdd] = useState(false);
  const [openBulk, setOpenBulk] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [confirmToggle, setConfirmToggle] = useState<MemberRow | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState("student");
  const [password, setPassword] = useState("");
  const [issued, setIssued] = useState<Record<string, string> | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/v1/users", { cache: "no-store" });
      if (!res.ok) throw new Error("دریافت فهرست کاربران ناموفق بود");
      const d = await res.json();
      setAllUsers(d.users ?? []);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "خطا در دریافت اطلاعات");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Defer so this effect never sets state synchronously (react-hooks/set-state-in-effect).
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  // Server-side filter params mirror client-side UX; filtering is applied client-side
  // on the already tenant-scoped payload to keep the table interactive and instant.
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allUsers.filter((u) => {
      if (roleFilter !== "all" && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.phone ?? "").includes(q)
      );
    });
  }, [allUsers, roleFilter, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  // Page resets are handled in the change handlers below (not in an effect),
  // keeping pagination state updates inside event handlers.
  const handleQueryChange = (value: string) => {
    setQuery(value);
    setPage(1);
  };

  const handleRoleFilterChange = (value: string) => {
    setRoleFilter(value);
    setPage(1);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, email, phone, role, password: password || undefined }),
      });
      const d = await res.json();
      if (!res.ok) {
        setFormError(d.error ?? "خطا در افزودن کاربر");
        return;
      }
      setToast({ msg: "کاربر به سازمان اضافه شد و اعلان دعوت ارسال گردید.", type: "success" });
      if (d.temporaryPasswords) setIssued(d.temporaryPasswords);
      setPassword("");
      setOpenAdd(false);
      setFullName("");
      setEmail("");
      setPhone("");
      setRole("student");
      load();
    } catch {
      setFormError("خطا در برقراری ارتباط با سرور");
    } finally {
      setSubmitting(false);
    }
  };

  const handleBulk = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const lines = bulkText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const bulk = lines
      .map((line) => {
        const [name, mail, r] = line.split(",").map((p) => p.trim());
        return {
          fullName: name || "",
          email: mail || "",
          role: ["instructor", "student", "teaching_assistant", "guest"].includes(r) ? r : "student",
        };
      })
      .filter((x) => x.fullName && x.email.includes("@"));

    if (bulk.length === 0) {
      setFormError("حداقل یک سطر معتبر با فرمت «نام, ایمیل, نقش» وارد کنید.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bulk }),
      });
      const d = await res.json();
      if (!res.ok) {
        setFormError(d.error ?? "خطا در ورود گروهی");
        return;
      }
      setToast({ msg: `${d.count} کاربر جدید با موفقیت به سازمان اضافه شد.`, type: "success" });
      setOpenBulk(false);
      setBulkText("");
      load();
    } catch {
      setFormError("خطا در برقراری ارتباط با سرور");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRoleChange = async (membershipId: string, nextRole: string) => {
    const res = await fetch(`/api/v1/users/${membershipId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: nextRole }),
    });
    const d = await res.json();
    if (!res.ok) {
      setToast({ msg: d.error ?? "خطا در تغییر نقش", type: "error" });
      return;
    }
    setToast({ msg: "نقش کاربر در این سازمان به‌روزرسانی شد.", type: "success" });
    load();
  };

  const handleToggleStatus = async (m: MemberRow) => {
    const nextStatus = m.status === "active" ? "suspended" : "active";
    const res = await fetch(`/api/v1/users/${m.membershipId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      setToast({
        msg: nextStatus === "active" ? "دسترسی کاربر فعال شد." : "دسترسی کاربر در این سازمان تعلیق شد.",
        type: "success",
      });
      setConfirmToggle(null);
      load();
    } else {
      setToast({ msg: "خطا در تغییر وضعیت کاربر", type: "error" });
    }
  };

  const columns: Array<Column<MemberRow>> = [
      {
        key: "name",
        header: "نام و نام خانوادگی",
        render: (u) => (
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-primary-soft text-primary text-xs font-bold flex items-center justify-center shrink-0">
              {u.fullName.slice(0, 1)}
            </div>
            <div className="min-w-0">
              <p className="font-bold text-ink truncate">{u.fullName}</p>
              <p className="text-[11px] text-ink-3 truncate ltr-num text-end">{u.email}</p>
            </div>
          </div>
        ),
      },
      {
        key: "phone",
        header: "شماره موبایل",
        hideOnMobile: true,
        render: (u) => <span className="ltr-num text-body-2">{u.phone || "—"}</span>,
      },
      {
        key: "role",
        header: "نقش سازمانی",
        render: (u) =>
          u.role === "org_owner" ? (
            <Badge variant="brand" size="sm">
              {TENANT_ROLE_LABELS.org_owner}
            </Badge>
          ) : (
            <Select
              value={u.role}
              onChange={(e) => handleRoleChange(u.membershipId, e.target.value)}
              aria-label={`تغییر نقش ${u.fullName}`}
              className="!h-9 !text-xs !w-auto min-w-[130px]"
            >
              <option value="org_admin">مدیر سازمان</option>
              <option value="academic_manager">مدیر آموزشی</option>
              <option value="instructor">استاد</option>
              <option value="teaching_assistant">دستیار استاد</option>
              <option value="student">دانشجو</option>
              <option value="guest">مهمان</option>
            </Select>
          ),
      },
      {
        key: "joined",
        header: "تاریخ عضویت",
        hideOnMobile: true,
        render: (u) => <span className="text-ink-2">{formatJalaliDate(u.joinedAt)}</span>,
      },
      {
        key: "status",
        header: "وضعیت",
        render: (u) => (
          <Badge variant={u.status === "active" ? "success" : "danger"} size="sm" dot>
            {u.status === "active" ? "فعال" : "تعلیق‌شده"}
          </Badge>
        ),
      },
      {
        key: "actions",
        header: "عملیات",
        align: "end",
        render: (u) =>
          u.role === "org_owner" ? (
            <span className="text-[11px] text-ink-3">—</span>
          ) : (
            <Button variant="outline" size="sm" onClick={() => setConfirmToggle(u)}>
              {u.status === "active" ? "تعلیق" : "فعال‌سازی"}
            </Button>
          ),
      },
    ];

  return (
    <div>
      <PageHeader
        eyebrow="مدیریت سازمان"
        title="کاربران و سطح دسترسی"
        subtitle="نقش هر کاربر مختص همین سازمان است؛ یک کاربر می‌تواند با نقش‌های متفاوت در چند سازمان عضو باشد."
        actions={
          <>
            <Button variant="outline" icon={Download} onClick={() => (window.location.href = "/api/v1/users?format=csv")}>
              خروجی CSV
            </Button>
            <Button variant="outline" icon={Upload} onClick={() => setOpenBulk(true)}>
              ورود گروهی
            </Button>
            <Button variant="primary" icon={UserPlus} onClick={() => setOpenAdd(true)}>
              دعوت کاربر
            </Button>
          </>
        }
      />

      <ToastBanner message={toast?.msg ?? null} type={toast?.type} onClose={() => setToast(null)} />

      {issued && (
        <div role="status" className="surface-card p-4 mb-5 space-y-2 border-[rgba(243,166,64,0.35)] bg-[#FEF4E7]">
          <p className="text-sm font-bold text-[#B7791F]">
            رمز موقت کاربر جدید — فقط همین یک‌بار نمایش داده می‌شود
          </p>
          {Object.entries(issued).map(([em, pw]) => (
            <p key={em} className="text-xs font-mono ltr-num text-[#333A4F] break-all">
              {em} : {pw}
            </p>
          ))}
          <p className="text-[11px] text-[#697087]">کاربر را از رمز موقت مطلع کنید تا پس از ورود آن را تغییر دهد.</p>
          <Button variant="outline" size="sm" onClick={() => setIssued(null)}>
            متوجه شدم، پنهان کن
          </Button>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <SearchField
          value={query}
          onChange={handleQueryChange}
          placeholder="جست‌وجو بر اساس نام، ایمیل یا موبایل..."
          label="جست‌وجوی کاربران"
          className="flex-1"
        />
        <Select
          value={roleFilter}
          onChange={(e) => handleRoleFilterChange(e.target.value)}
          aria-label="فیلتر نقش کاربران"
          className="sm:w-52"
        >
          {ROLE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </div>

      {/* Result summary */}
      {!loading && !loadError && (
        <p className="text-xs text-ink-2 mb-3">
          {filtered.length === 0
            ? "نتیجه‌ای یافت نشد"
            : `${new Intl.NumberFormat("fa-IR").format(filtered.length)} کاربر یافت شد`}
          {query.trim() && <> برای «{query.trim()}»</>}
        </p>
      )}

      {loadError ? (
        <div className="surface-card p-10 text-center">
          <p className="text-sm font-bold text-danger-deep">{loadError}</p>
          <Button variant="primary" className="mt-4" onClick={load}>
            تلاش مجدد
          </Button>
        </div>
      ) : loading ? (
        <DataTableSkeleton rows={7} />
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={pageRows}
            rowKey={(u) => u.membershipId}
            emptyTitle="کاربری یافت نشد"
            emptyDescription={
              query.trim() || roleFilter !== "all"
                ? "هیچ کاربری با معیارهای جست‌وجوی فعلی مطابقت ندارد. فیلترها را تغییر دهید یا کاربر جدیدی دعوت کنید."
                : "هنوز کاربری به این سازمان اضافه نشده است. اولین کاربر را دعوت کنید تا بتوانید نقش و دسترسی تعیین کنید."
            }
          />
          <Pagination
            page={currentPage}
            totalPages={totalPages}
            onPageChange={setPage}
            totalItems={filtered.length}
            perPage={PAGE_SIZE}
          />
        </>
      )}

      {/* Add user */}
      <Modal
        open={openAdd}
        onClose={() => setOpenAdd(false)}
        title="دعوت و افزودن کاربر جدید"
        subtitle="کاربر جدید با نقش انتخابی به فضای کاری سازمان جاری اضافه می‌شود."
      >
        <form onSubmit={handleAdd} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-danger-soft border border-[rgba(228,85,101,0.22)] text-xs font-medium text-danger-deep">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="نام و نام خانوادگی" required htmlFor="user-name">
              <Input
                id="user-name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="مثال: زهرا صادقی"
              />
            </Field>
            <Field label="نقش در این سازمان" required htmlFor="user-role">
              <Select id="user-role" value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="student">دانشجو</option>
                <option value="instructor">استاد</option>
                <option value="teaching_assistant">دستیار استاد</option>
                <option value="academic_manager">مدیر آموزشی</option>
                <option value="org_admin">مدیر سازمان</option>
                <option value="guest">مهمان</option>
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="ایمیل" required htmlFor="user-email" hint="برای ورود کاربر به سامانه استفاده می‌شود">
              <Input
                id="user-email"
                required
                type="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="user@example.ir"
                className="text-left"
              />
            </Field>
            <Field label="شماره موبایل" htmlFor="user-phone">
              <Input
                id="user-phone"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="09121234567"
                className="text-left"
              />
            </Field>
          </div>
          <Field label="رمز عبور اولیه" htmlFor="user-pass" hint="اگر خالی بماند، یک رمز موقت امن ساخته و یک‌بار نمایش داده می‌شود. کاربر باید پس از ورود آن را تغییر دهد.">

            <Input
              id="user-pass"
              dir="ltr"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="font-mono text-left"
            />
          </Field>
          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="outline" onClick={() => setOpenAdd(false)} disabled={submitting}>
              انصراف
            </Button>
            <Button type="submit" variant="primary" loading={submitting}>
              افزودن کاربر
            </Button>
          </div>
        </form>
      </Modal>

      {/* Bulk import */}
      <Modal
        open={openBulk}
        onClose={() => setOpenBulk(false)}
        title="ورود گروهی کاربران"
        subtitle="هر خط یک کاربر با فرمت: نام و نام خانوادگی, ایمیل, نقش (student یا instructor)"
      >
        <form onSubmit={handleBulk} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-danger-soft border border-[rgba(228,85,101,0.22)] text-xs font-medium text-danger-deep">
              {formError}
            </div>
          )}
          <Field label="فهرست کاربران" required htmlFor="bulk-input">
            <textarea
              id="bulk-input"
              required
              rows={7}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={`زهرا صادقی, zahra@example.ir, student\nدکتر مهدی باقری, bagheri@example.ir, instructor`}
              className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-white text-xs leading-7 focus:outline-none focus:border-primary focus:shadow-[0_0_0_3px_rgba(30, 111, 241,0.16)]"
            />
          </Field>
          <div className="flex justify-end gap-2.5">
            <Button variant="outline" onClick={() => setOpenBulk(false)} disabled={submitting}>
              انصراف
            </Button>
            <Button type="submit" variant="primary" loading={submitting}>
              وارد کردن گروهی
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmToggle)}
        onClose={() => setConfirmToggle(null)}
        onConfirm={() => confirmToggle && handleToggleStatus(confirmToggle)}
        loading={submitting}
        title={confirmToggle?.status === "active" ? "تعلیق دسترسی کاربر" : "فعال‌سازی دسترسی کاربر"}
        description={
          confirmToggle?.status === "active"
            ? `دسترسی «${confirmToggle?.fullName ?? ""}» به فضای کاری این سازمان موقتاً مسدود می‌شود. سابقه فعالیت‌ها حفظ خواهد شد.`
            : `دسترسی «${confirmToggle?.fullName ?? ""}» به فضای کاری این سازمان مجدداً فعال می‌شود.`
        }
        confirmLabel={confirmToggle?.status === "active" ? "تعلیق دسترسی" : "فعال‌سازی دسترسی"}
        danger={confirmToggle?.status === "active"}
      />
    </div>
  );
}
