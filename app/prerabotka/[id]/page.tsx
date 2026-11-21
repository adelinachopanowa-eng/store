"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { photoUrl } from "@/components/PhotoUpload";
import { Company } from "@/lib/types";
import { Loading } from "@/components/ui";

const t = (n: number | null | undefined) =>
  (n ?? 0).toLocaleString("bg-BG", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const eur = (n: number | null | undefined) =>
  (n ?? 0).toLocaleString("bg-BG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function dateTime(iso: string | null | undefined) {
  if (!iso) return { d: "—", tm: "—" };
  const dt = new Date(iso);
  return {
    d: dt.toLocaleDateString("bg-BG"),
    tm: dt.toLocaleTimeString("bg-BG", { hour: "2-digit", minute: "2-digit" }),
  };
}

export default function ProcessingProtocol() {
  const params = useParams();
  const id = String(params?.id || "");
  const router = useRouter();

  const [p, setP] = useState<any | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [doc, comp] = await Promise.all([
        supabase
          .from("wh_processing")
          .select(
            "*, in_mat:input_material_id(name, code), wh_processing_outputs(quantity_kg, value, unit_cost, wh_materials(name))"
          )
          .eq("id", id)
          .single(),
        supabase.from("wh_company").select("*").eq("id", 1).single(),
      ]);
      setP(doc.data);
      setCompany(comp.data as Company);
      setLoading(false);
    })();
  }, [id]);

  if (loading) return <Loading />;
  if (!p)
    return <div className="p-10 text-center text-slate-400">Протоколът не е намерен.</div>;

  const outs: any[] = p.wh_processing_outputs || [];
  const outQty = outs.reduce((s, o) => s + Number(o.quantity_kg || 0), 0);
  const outVal = outs.reduce((s, o) => s + Number(o.value || 0), 0);
  const when = dateTime(p.doc_date);
  const created = dateTime(p.created_at);
  const now = dateTime(new Date().toISOString());
  const photos: string[] = p.photo_paths || [];

  return (
    <div className="py-6 flex flex-col items-center">
      <div className="no-print mb-4 flex gap-2">
        <button className="btn-secondary" onClick={() => router.push("/prerabotka")}>
          ← Назад
        </button>
        <button className="btn-primary" onClick={() => window.print()}>
          🖨 Печат
        </button>
      </div>

      <div
        className="print-sheet relative bg-white shadow-sm border border-slate-200 mx-auto"
        style={{ width: "210mm", minHeight: "297mm", padding: "16mm" }}
      >
        {p.voided && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="-rotate-12 rounded-xl border-[6px] border-red-500/40 px-10 py-4 text-6xl font-black tracking-widest text-red-500/30">
              АНУЛИРАН
            </div>
          </div>
        )}

        {/* Хедър */}
        <div className="flex items-end justify-between border-b-4 border-brand-600 pb-4">
          <div>
            <div className="text-2xl font-black tracking-tight text-brand-700">
              {company?.name || "—"}
            </div>
            <div className="text-xs text-slate-600 mt-1 leading-relaxed">
              {company?.eik && <span>ЕИК: {company.eik}　</span>}
              {company?.vat_no && <span>ДДС: {company.vat_no}</span>}
              {(company?.address || company?.city) && (
                <div>{[company?.address, company?.city].filter(Boolean).join(", ")}</div>
              )}
              {(company?.phone || company?.email) && (
                <div>
                  {[company?.phone && `тел. ${company.phone}`, company?.email]
                    .filter(Boolean)
                    .join("　·　")}
                </div>
              )}
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs uppercase tracking-widest text-slate-500">
              Протокол за преработка
            </div>
            <div className="text-4xl font-black text-brand-700">№ {p.seq_no ?? "—"}</div>
            {company?.site_name && (
              <div className="text-xs text-slate-500 mt-1">Площадка: {company.site_name}</div>
            )}
          </div>
        </div>

        {/* Дата */}
        <div className="flex justify-between items-center bg-brand-50 rounded-lg px-4 py-3 mt-5 text-sm">
          <div>
            <span className="text-slate-500">Дата на преработка: </span>
            <span className="font-bold text-slate-900">{when.d}</span>
          </div>
          <div>
            <span className="text-slate-500">Час: </span>
            <span className="font-bold text-slate-900">{when.tm}</span>
          </div>
          <div>
            <span className="text-slate-500">Въведен на: </span>
            <span className="font-semibold text-slate-900">
              {created.d} {created.tm}
            </span>
          </div>
        </div>

        {/* Вложено */}
        <div className="mt-5">
          <div className="text-[10px] uppercase tracking-widest text-slate-400 mb-1">
            Вложен материал
          </div>
          <div className="border border-slate-300 rounded-lg overflow-hidden">
            <div className="flex items-stretch divide-x divide-slate-200">
              <div className="flex-1 px-4 py-3">
                <div className="text-base font-bold text-slate-900">
                  {p.in_mat?.name || "—"}
                </div>
                {p.in_mat?.code && (
                  <div className="text-xs text-slate-500">код {p.in_mat.code}</div>
                )}
              </div>
              <div className="px-4 py-3 text-right">
                <div className="text-[10px] uppercase tracking-widest text-slate-400">
                  Количество
                </div>
                <div className="text-base font-bold tabular-nums text-slate-900">
                  {t(p.input_quantity)} т
                </div>
              </div>
              <div className="px-4 py-3 text-right">
                <div className="text-[10px] uppercase tracking-widest text-slate-400">
                  Средна цена
                </div>
                <div className="text-base font-bold tabular-nums text-slate-900">
                  {eur(p.input_avg_cost)} €/т
                </div>
              </div>
              <div className="px-4 py-3 text-right bg-cream">
                <div className="text-[10px] uppercase tracking-widest text-slate-400">
                  Себестойност
                </div>
                <div className="text-base font-black tabular-nums text-brand-700">
                  {eur(p.input_value)} €
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Добито */}
        <div className="mt-5">
          <div className="text-[10px] uppercase tracking-widest text-slate-400 mb-1">
            Добити материали
          </div>
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-brand-600 text-white">
                <th className="text-left font-semibold px-3 py-2 border border-brand-700">№</th>
                <th className="text-left font-semibold px-3 py-2 border border-brand-700">
                  Материал
                </th>
                <th className="text-right font-semibold px-3 py-2 border border-brand-700">
                  Количество (т)
                </th>
                <th className="text-right font-semibold px-3 py-2 border border-brand-700">
                  Ед. себестойност (€/т)
                </th>
                <th className="text-right font-semibold px-3 py-2 border border-brand-700">
                  Стойност (€)
                </th>
              </tr>
            </thead>
            <tbody>
              {outs.map((o, i) => (
                <tr key={i} className={i % 2 ? "bg-cream" : "bg-white"}>
                  <td className="px-3 py-2 border border-slate-300">{i + 1}</td>
                  <td className="px-3 py-2 border border-slate-300 font-medium">
                    {o.wh_materials?.name || "—"}
                  </td>
                  <td className="px-3 py-2 border border-slate-300 text-right tabular-nums">
                    {t(o.quantity_kg)}
                  </td>
                  <td className="px-3 py-2 border border-slate-300 text-right tabular-nums font-semibold">
                    {eur(o.unit_cost)}
                  </td>
                  <td className="px-3 py-2 border border-slate-300 text-right tabular-nums">
                    {eur(o.value)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-brand-50 font-bold">
                <td className="px-3 py-2 border border-slate-300" colSpan={2}>
                  ОБЩО ДОБИТО
                </td>
                <td className="px-3 py-2 border border-slate-300 text-right tabular-nums">
                  {t(outQty)}
                </td>
                <td className="px-3 py-2 border border-slate-300"></td>
                <td className="px-3 py-2 border border-slate-300 text-right tabular-nums">
                  {eur(outVal)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Фира и добив */}
        <div className="mt-4 grid grid-cols-2 gap-4">
          <div className="rounded-lg border-2 border-amber-300 bg-amber-50 px-5 py-3">
            <div className="text-[10px] uppercase tracking-widest text-amber-700">
              Фира (технологична загуба)
            </div>
            <div className="text-3xl font-black tabular-nums text-amber-700">
              {t(p.waste_quantity)} <span className="text-lg">т</span>
            </div>
          </div>
          <div className="rounded-lg bg-brand-600 px-5 py-3 text-white">
            <div className="text-[10px] uppercase tracking-widest text-accent-400">
              Добив (възвръщаемост)
            </div>
            <div className="text-3xl font-black tabular-nums">
              {Number(p.yield_pct ?? 0).toFixed(1)} <span className="text-lg">%</span>
            </div>
          </div>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
          Фирата се отписва количествено от склада. Цялата себестойност на вложения материал
          ({eur(p.input_value)} €) е прехвърлена върху добитите материали, поради което тяхната
          единична себестойност е по-висока от тази на вложения.
        </p>

        {/* Бележка */}
        {p.note && (
          <div className="mt-4 border border-slate-200 rounded-lg p-3">
            <div className="text-[10px] uppercase tracking-widest text-slate-400 mb-1">
              Бележка
            </div>
            <div className="text-sm text-slate-700">{p.note}</div>
          </div>
        )}

        {/* Анулиране */}
        {p.voided && (
          <div className="mt-4 border-2 border-red-300 bg-red-50 rounded-lg p-3">
            <div className="text-[10px] uppercase tracking-widest text-red-600 mb-1">
              Документът е анулиран
            </div>
            <div className="text-sm text-red-800">
              {p.void_reason || "Без посочена причина"}
              {p.voided_at && ` · ${dateTime(p.voided_at).d} ${dateTime(p.voided_at).tm}`}
            </div>
          </div>
        )}

        {/* Снимки */}
        {photos.length > 0 && (
          <div className="mt-5">
            <div className="text-[10px] uppercase tracking-widest text-slate-400 mb-2">
              Снимки от преработката
            </div>
            <div className="grid grid-cols-3 gap-3">
              {photos.map((path) => (
                <div key={path} className="print-avoid-break">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photoUrl(path)}
                    alt="снимка от преработката"
                    className="w-full rounded-lg border border-slate-300 object-cover"
                    style={{ height: "45mm" }}
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Подпис */}
        <div className="mt-20 flex justify-end">
          <div className="text-center w-64">
            <div className="border-t border-slate-400 pt-1 text-sm text-slate-600">
              Преработил (подпис)
            </div>
          </div>
        </div>

        <div className="mt-10 pt-4 border-t border-slate-200 text-center text-[10px] text-slate-400">
          Документът е генериран от складовата система на {company?.name || ""} · {now.d} {now.tm}
        </div>
      </div>
    </div>
  );
}
