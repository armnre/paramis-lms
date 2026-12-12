"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, Eye, FileText, FolderOpen, Lock, Paperclip, Plus, Trash2 } from "lucide-react";
import { useWorkspace } from "@/components/AppShell";
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  SkeletonCard,
  ToastBanner,
} from "@/components/ui";
import { ListFilters, optionsFrom } from "@/components/ListFilters";
import { formatNumber, MATERIAL_CATEGORY_LABELS } from "@/lib/format";
import { hasPermission } from "@/lib/rbac";

interface MaterialItem {
  id: string;
  courseId: string;
  courseTitle: string;
  courseCode: string;
  title: string;
  description: string;
  category: string;
  moduleOrder: number;
  fileSizeMb: number;
  fileId: string | null;
  contentBody: string;
  allowDownload: boolean;
  uploaderName: string | null;
}

const MAX_MB = 25;

export default function MaterialsPage() {
  const { me } = useWorkspace();
  const role = me?.activeMembership?.role ?? "student";
  const canManage = hasPermission(role, "materials:manage");

  const [items, setItems] = useState<MaterialItem[]>([]);
  const [mq, setMq] = useState("");
  const [mcat, setMcat] = useState("all");
  const [courses, setCourses] = useState<Array<{ id: string; title: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [viewing, setViewing] = useState<MaterialItem | null>(null);
  const [openCreate, setOpenCreate] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<MaterialItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  const [courseId, setCourseId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("pdf");
  const [moduleOrder, setModuleOrder] = useState(1);
  const [contentBody, setContentBody] = useState("");
  const [externalUrl, setExternalUrl] = useState("");
  const [allowDownload, setAllowDownload] = useState(true);
  const [file, setFile] = useState<File | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [mRes, cRes] = await Promise.all([
        fetch("/api/v1/materials", { cache: "no-store" }),
        canManage ? fetch("/api/v1/courses", { cache: "no-store" }) : Promise.resolve(null),
      ]);
      if (!mRes.ok) throw new Error("دریافت محتوای آموزشی ناموفق بود.");
      const d = await mRes.json();
      setItems(d.materials ?? []);
      if (cRes && cRes.ok) {
        const cd = await cRes.json();
        setCourses(cd.courses ?? []);
        setCourseId((prev) => prev || cd.courses?.[0]?.id || "");
      }
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "خطا در دریافت اطلاعات");
    } finally {
      setLoading(false);
    }
  }, [canManage]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setContentBody("");
    setExternalUrl("");
    setFile(null);
    setFormError(null);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (file && file.size > MAX_MB * 1024 * 1024) {
      setFormError(`حجم فایل بیش از ${MAX_MB} مگابایت است.`);
      return;
    }
    if (!file && !externalUrl && !contentBody) {
      setFormError("یکی از موارد فایل، لینک منبع یا متن آموزشی را وارد کنید.");
      return;
    }
    setSubmitting(true);
    try {
      let fileId: string | null = null;
      if (file) {
        const form = new FormData();
        form.append("file", file);
        form.append("purpose", "material");
        const up = await fetch("/api/v1/files", { method: "POST", body: form });
        const upData = await up.json();
        if (!up.ok) {
          setFormError(upData.error ?? "بارگذاری فایل ناموفق بود.");
          return;
        }
        fileId = upData.file.id;
      }

      const res = await fetch("/api/v1/materials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId,
          title,
          description,
          category,
          moduleOrder: Number(moduleOrder),
          fileSizeMb: file ? Math.max(0.01, file.size / (1024 * 1024)) : 0,
          contentBody,
          externalUrl: externalUrl || null,
          allowDownload,
          fileId,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setFormError(d.error ?? "خطا در انتشار محتوا");
        return;
      }
      setToast({ msg: "محتوای آموزشی منتشر شد.", type: "success" });
      setOpenCreate(false);
      resetForm();
      load();
    } catch {
      setFormError("خطا در برقراری ارتباط با سرور. اتصال اینترنت را بررسی کنید.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (m: MaterialItem) => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/v1/materials/${m.id}`, { method: "DELETE" });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setToast({ msg: d.error ?? "حذف محتوا ناموفق بود.", type: "error" });
        return;
      }
      setToast({ msg: "محتوا حذف شد.", type: "success" });
      setConfirmDelete(null);
      load();
    } catch {
      setToast({ msg: "خطا در برقراری ارتباط با سرور.", type: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  const mql = mq.trim().toLowerCase();
  const visibleItems = items.filter(
    (m) => (mcat === "all" || m.category === mcat) && (!mql || `${m.title} ${m.courseTitle} ${m.courseCode} ${m.description}`.toLowerCase().includes(mql))
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="محتوا"
        title="کتابخانه محتوای آموزشی"
        subtitle="جزوه‌ها، اسلایدها و منابع درسی؛ مستقل از کلاس آنلاین، حتی در صورت قطع BigBlueButton."
        actions={
          canManage && (
            <Button variant="primary" icon={Plus} onClick={() => setOpenCreate(true)}>
              انتشار محتوای جدید
            </Button>
          )
        }
      />

      <ToastBanner message={toast?.msg ?? null} type={toast?.type} onClose={() => setToast(null)} />

      {loadError ? (
        <ErrorState description={loadError} onRetry={load} />
      ) : loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={FolderOpen}
          title="محتوایی منتشر نشده است"
          description={
            canManage
              ? "اولین جزوه یا فایل آموزشی را بارگذاری کنید تا دانشجویان بتوانند به آن دسترسی داشته باشند."
              : "هنوز محتوایی برای دوره‌های شما منتشر نشده است."
          }
          action={
            canManage ? (
              <Button variant="primary" icon={Plus} onClick={() => setOpenCreate(true)}>
                انتشار محتوا
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
        <ListFilters query={mq} onQuery={setMq} placeholder="جست‌وجو در عنوان، دوره یا توضیحات…" options={optionsFrom(items, (m) => m.category)} value={mcat} onValue={setMcat} />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleItems.length === 0 && <p className="md:col-span-2 lg:col-span-3 py-12 text-center text-sm text-ink-3">محتوایی با این فیلتر پیدا نشد.</p>}
          {visibleItems.map((m) => (
            <article key={m.id} className="animate-rise surface-card p-5 flex flex-col justify-between gap-4" data-interactive="true">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="brand" size="sm">
                    {MATERIAL_CATEGORY_LABELS[m.category] ?? m.category}
                  </Badge>
                  <span className="text-[11px] text-[#9AA1B4]">فصل {formatNumber(m.moduleOrder)}</span>
                </div>
                <h3 className="text-sm font-extrabold text-ink mt-3 leading-6">{m.title}</h3>
                <p className="text-[11px] text-ink-2 mt-1">{m.courseTitle}</p>
                {m.description && <p className="text-xs text-body-2 mt-2 line-clamp-2 leading-6">{m.description}</p>}
              </div>
              <div className="pt-3 border-t border-[#F0F2F8] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[11px] text-ink-2 min-w-0">
                  {m.fileId ? (
                    <span className="inline-flex items-center gap-1">
                      <Paperclip className="w-3.5 h-3.5" aria-hidden="true" />
                      {formatNumber(Number(m.fileSizeMb.toFixed(1)))} مگابایت
                    </span>
                  ) : (
                    <span>منبع آنلاین / متنی</span>
                  )}
                  {!m.allowDownload && (
                    <span className="inline-flex items-center gap-1 text-[#B7791F] font-bold">
                      <Lock className="w-3 h-3" aria-hidden="true" /> فقط مشاهده
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Button variant="outline" size="sm" icon={Eye} onClick={() => setViewing(m)}>
                    مشاهده
                  </Button>
                  {canManage && (
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={Trash2}
                      aria-label={`حذف محتوای ${m.title}`}
                      onClick={() => setConfirmDelete(m)}
                    />
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
        </>
      )}

      {/* Viewer */}
      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing?.title ?? ""}
        subtitle={viewing ? `${viewing.courseTitle} · ${MATERIAL_CATEGORY_LABELS[viewing.category] ?? ""}` : ""}
        maxWidth="max-w-2xl"
      >
        {viewing && (
          <div className="space-y-5">
            {viewing.contentBody && (
              <div className="p-5 rounded-xl bg-[#F7F8FC] border border-line text-sm text-body leading-8 whitespace-pre-line">
                {viewing.contentBody}
              </div>
            )}
            {viewing.description && !viewing.contentBody && (
              <p className="text-sm text-body-2 leading-7">{viewing.description}</p>
            )}
            {viewing.fileId && viewing.allowDownload && (
              <a
                href={`/api/v1/files/${viewing.fileId}`}
                className="inline-flex items-center gap-2 px-4 h-10 rounded-xl bg-[var(--tenant-accent,#1E6FF1)] text-white text-sm font-bold"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                دانلود فایل
              </a>
            )}
            {viewing.fileId && !viewing.allowDownload && (
              <p className="text-xs text-[#B7791F] bg-[#FEF4E7] border border-[rgba(243,166,64,0.28)] rounded-xl p-3">
                این فایل فقط برای مشاهده است و دانلود آن توسط مدرس محدود شده است.
              </p>
            )}
            {!viewing.fileId && !viewing.contentBody && (
              <p className="text-sm text-ink-2">برای این منبع فایل یا متن ثبت نشده است.</p>
            )}
            <div className="flex items-center gap-2 text-xs text-ink-2">
              <FileText className="w-4 h-4" aria-hidden="true" />
              {viewing.uploaderName ? `منتشرشده توسط ${viewing.uploaderName}` : "منتشرشده در سازمان"}
            </div>
          </div>
        )}
      </Modal>

      {/* Create */}
      <Modal
        open={openCreate}
        onClose={() => {
          setOpenCreate(false);
          resetForm();
        }}
        title="انتشار محتوای آموزشی جدید"
        subtitle={`فایل‌های مجاز: PDF، PPTX، DOCX، تصویر (PNG/JPG/WEBP) تا ${MAX_MB} مگابایت`}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <div role="alert" className="p-3 rounded-xl bg-danger-soft border border-[rgba(228,85,101,0.22)] text-xs font-medium text-danger-deep">
              {formError}
            </div>
          )}
          <Field label="دوره مرتبط" required htmlFor="mat-course">
            <Select id="mat-course" required value={courseId} onChange={(e) => setCourseId(e.target.value)}>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="عنوان منبع" required htmlFor="mat-title">
            <Input id="mat-title" required minLength={3} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="مثال: جزوه جلسه ۷" />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="نوع محتوا" htmlFor="mat-cat">
              <Select id="mat-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="pdf">فایل PDF / جزوه</option>
                <option value="slides">اسلاید</option>
                <option value="image">تصویر</option>
                <option value="article">متن آموزشی</option>
                <option value="link">لینک خارجی</option>
              </Select>
            </Field>
            <Field label="شماره فصل" htmlFor="mat-order">
              <Input id="mat-order" type="number" min={1} value={moduleOrder} onChange={(e) => setModuleOrder(Number(e.target.value))} className="tabular-nums" />
            </Field>
          </div>
          <Field label="فایل آموزشی" htmlFor="mat-file" hint="اختیاری — در صورت نیاز فایل را انتخاب کنید">
            <input
              id="mat-file"
              type="file"
              accept=".pdf,.pptx,.docx,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block w-full text-xs text-body-2 file:me-3 file:px-3 file:h-9 file:rounded-lg file:border-0 file:bg-[#EAF2FF] file:text-[#1E6FF1] file:font-bold file:cursor-pointer"
            />
            {file && (
              <p className="text-[11px] text-ink-2 mt-1.5">
                {file.name} · {formatNumber(Number((file.size / (1024 * 1024)).toFixed(2)))} مگابایت
              </p>
            )}
          </Field>
          <Field label="لینک منبع خارجی" htmlFor="mat-url" hint="باید با http:// یا https:// شروع شود">
            <Input id="mat-url" type="url" dir="ltr" value={externalUrl} onChange={(e) => setExternalUrl(e.target.value)} placeholder="https://" className="text-left" />
          </Field>
          <Field label="متن آموزشی" htmlFor="mat-body">
            <textarea
              id="mat-body"
              rows={4}
              value={contentBody}
              onChange={(e) => setContentBody(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-white text-sm leading-7 focus:outline-none focus:border-[#1E6FF1]"
            />
          </Field>
          <label className="flex items-center gap-2 text-xs font-medium text-body cursor-pointer">
            <input type="checkbox" checked={allowDownload} onChange={(e) => setAllowDownload(e.target.checked)} className="w-4 h-4 accent-[#1E6FF1]" />
            اجازه دانلود فایل برای دانشجویان
          </label>
          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="outline" onClick={() => setOpenCreate(false)} disabled={submitting}>
              انصراف
            </Button>
            <Button type="submit" variant="primary" loading={submitting}>
              {file ? "بارگذاری و انتشار" : "انتشار محتوا"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => confirmDelete && handleDelete(confirmDelete)}
        loading={submitting}
        title="حذف محتوای آموزشی"
        description={`منبع «${confirmDelete?.title ?? ""}» حذف می‌شود و دیگر برای دانشجویان قابل دسترسی نخواهد بود.`}
        confirmLabel="حذف محتوا"
      />
    </div>
  );
}
