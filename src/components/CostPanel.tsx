"use client";

import { Fragment } from "react";
import { Btn, Icon, NumField } from "./ui";
import { costToCsv, type CostResult } from "@/lib/cost";
import { defaultCost } from "@/lib/defaults";
import { idr, num } from "@/lib/format";
import type { CategoryId, CostMethod, CostSettings } from "@/lib/types";

interface Props {
  result: CostResult;
  cost: CostSettings;
  projectName: string;
  onChange(next: CostSettings): void;
  onClose(): void;
}

export default function CostPanel({ result, cost, projectName, onChange, onClose }: Props) {
  const setCat = (id: CategoryId, patch: Partial<CostSettings["categories"][CategoryId]>) =>
    onChange({
      ...cost,
      categories: { ...cost.categories, [id]: { ...cost.categories[id], ...patch } },
    });
  const setMethod = (id: CategoryId, method: CostMethod) => setCat(id, { method });
  const setRate = (id: CategoryId, rate: number) => setCat(id, { rate });
  const setCoeff = (id: CategoryId, materialId: string, qty: number) =>
    setCat(id, {
      coeffs: cost.categories[id].coeffs.map((c) =>
        c.materialId === materialId ? { ...c, qty } : c,
      ),
    });
  const setPrice = (materialId: string, price: number) =>
    onChange({
      ...cost,
      materials: cost.materials.map((m) => (m.id === materialId ? { ...m, price } : m)),
    });

  const download = () => {
    const blob = new Blob(["\uFEFF" + costToCsv(projectName, result, cost)], {
      type: "text/csv;charset=utf-8",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `estimasi-biaya-${projectName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const th = "px-2 py-1.5 text-left text-[11px] font-semibold uppercase tracking-wide text-muted";
  const td = "px-2 py-1.5 align-middle";

  return (
    <section className="absolute bottom-3 right-3 top-3 z-20 w-[min(820px,calc(100%-24px))] overflow-y-auto rounded-xl border border-line bg-surface shadow-2xl">
      <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-line bg-surface px-4 py-3">
        <Icon name="Calculator" className="h-5 w-5 text-accent-strong" />
        <div>
          <h2 className="text-sm font-semibold">Estimasi biaya bahan & pekerjaan</h2>
          <p className="text-xs text-muted">
            Dihitung otomatis dari gambar 3D. Semua harga dapat diubah.
          </p>
        </div>
        <div className="ml-auto flex gap-1.5">
          <Btn size="sm" onClick={download}>
            <Icon name="Download" className="h-3.5 w-3.5" /> CSV
          </Btn>
          <Btn size="sm" onClick={onClose} title="Tutup">
            <Icon name="X" className="h-4 w-4" />
          </Btn>
        </div>
      </header>

      <div className="space-y-5 p-4">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-xl bg-accent p-3 text-onaccent sm:col-span-2">
            <div className="text-xs opacity-80">Total estimasi</div>
            <div className="text-xl font-bold">{idr(result.total)}</div>
            <div className="mt-0.5 text-xs opacity-80">
              {num(result.builtArea)} m² terbangun
              {result.parkingArea > 0 ? ` · ${num(result.parkingArea)} m² parkir` : ""}
              {result.builtArea + result.parkingArea > 0
                ? ` · ${idr(result.total / (result.builtArea + result.parkingArea))}/m²`
                : ""}
            </div>
          </div>
          <div className="rounded-xl border border-line bg-surface2 p-3">
            <div className="text-xs text-muted">Biaya langsung</div>
            <div className="text-sm font-semibold">{idr(result.direct)}</div>
            <div className="mt-0.5 text-[11px] text-muted">
              Overhead {idr(result.overhead)} · PPN {idr(result.tax)}
            </div>
          </div>
          <div className="rounded-xl border border-line bg-surface2 p-3">
            <div className="text-xs text-muted">Metode aktif</div>
            <div className="text-sm font-semibold">
              {result.categories.filter((c) => c.quantity > 0 && c.method === "akumulasi").length} akumulasi
            </div>
            <div className="mt-0.5 text-[11px] text-muted">
              {result.categories.filter((c) => c.quantity > 0 && c.method === "dasar").length} rincian bahan
            </div>
          </div>
        </div>

        <div>
          <h3 className="mb-1 text-sm font-semibold">Rincian per kategori</h3>
          <p className="mb-2 text-xs text-muted">
            <b>Akumulasi</b> = harga pekerjaan terpasang per m²/unit (bahan + tenaga).{" "}
            <b>Bahan</b> = dirinci dari harga bahan dasar. Pilih metode per kategori.
          </p>
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full text-xs">
              <thead className="bg-surface2">
                <tr>
                  <th className={th}>Kategori</th>
                  <th className={`${th} text-right`}>Volume</th>
                  <th className={th}>Metode</th>
                  <th className={th}>Harga satuan</th>
                  <th className={`${th} text-right`}>Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {result.categories.map((c) => (
                  <Fragment key={c.id}>
                    <tr className={c.quantity > 0 ? "" : "opacity-45"}>
                      <td className={`${td} font-medium`}>{c.name}</td>
                      <td className={`${td} whitespace-nowrap text-right`}>
                        {num(c.quantity)} {c.unit}
                      </td>
                      <td className={td}>
                        {c.hasBase ? (
                          <div className="inline-flex rounded-md border border-line p-0.5">
                            <button
                              type="button"
                              onClick={() => setMethod(c.id, "akumulasi")}
                              className={`rounded px-1.5 py-0.5 text-[11px] ${c.method === "akumulasi" ? "bg-accent text-onaccent" : "text-muted"}`}
                            >
                              Akumulasi
                            </button>
                            <button
                              type="button"
                              onClick={() => setMethod(c.id, "dasar")}
                              className={`rounded px-1.5 py-0.5 text-[11px] ${c.method === "dasar" ? "bg-accent text-onaccent" : "text-muted"}`}
                            >
                              Bahan
                            </button>
                          </div>
                        ) : (
                          <span className="text-muted">Akumulasi</span>
                        )}
                      </td>
                      <td className={`${td} w-36`}>
                        {c.method === "akumulasi" ? (
                          <NumField
                            value={c.rate}
                            step={5000}
                            min={0}
                            onChange={(v) => setRate(c.id, v)}
                          />
                        ) : (
                          <span className="text-muted">{idr(c.unitCost)}</span>
                        )}
                      </td>
                      <td className={`${td} whitespace-nowrap text-right font-medium`}>
                        {idr(c.subtotal)}
                      </td>
                    </tr>
                    {c.method === "dasar" &&
                      c.lines.map((l) => (
                        <tr key={l.materialId} className="bg-surface2 text-[11px]">
                          <td className={`${td} pl-5 text-muted`}>↳ {l.name}</td>
                          <td className={`${td} whitespace-nowrap text-right text-muted`}>
                            {num(l.qty)} {l.unit}
                          </td>
                          <td className={td}>
                            <div className="flex items-center gap-1">
                              <div className="w-20">
                                <NumField
                                  value={l.coeff}
                                  step={0.01}
                                  min={0}
                                  onChange={(v) => setCoeff(c.id, l.materialId, v)}
                                />
                              </div>
                              <span className="text-muted">
                                {l.unit}/{c.unit}
                              </span>
                            </div>
                          </td>
                          <td className={`${td} whitespace-nowrap text-muted`}>
                            {idr(l.price)}/{l.unit}
                          </td>
                          <td className={`${td} whitespace-nowrap text-right`}>{idr(l.subtotal)}</td>
                        </tr>
                      ))}
                    {c.method === "akumulasi" && c.quantity > 0 && c.lines.length > 0 && (
                      <tr className="bg-surface2 text-[11px] text-muted">
                        <td colSpan={5} className={`${td} pl-5`}>
                          Referensi kebutuhan bahan:{" "}
                          {c.lines.map((l) => `${l.name} ${num(l.qty)} ${l.unit}`).join(" · ")}{" "}
                          (tidak dihitung dalam total)
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
              <tfoot className="border-t-2 border-line bg-surface2 font-semibold">
                <tr>
                  <td className={td} colSpan={4}>
                    Biaya langsung
                  </td>
                  <td className={`${td} text-right`}>{idr(result.direct)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        <div>
          <h3 className="mb-1 text-sm font-semibold">Biaya dasar — harga bahan</h3>
          <p className="mb-2 text-xs text-muted">
            Masukkan harga referensi bahan. Kebutuhan dihitung dari koefisien per m²/unit pada
            tabel di atas.
          </p>
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full text-xs">
              <thead className="bg-surface2">
                <tr>
                  <th className={th}>Bahan</th>
                  <th className={th}>Harga satuan (Rp)</th>
                  <th className={`${th} text-right`}>Kebutuhan</th>
                  <th className={`${th} text-right`}>Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {result.materials.map((m) => (
                  <tr key={m.id}>
                    <td className={td}>
                      <div className="font-medium">{m.name}</div>
                      {m.note && <div className="text-[11px] text-muted">{m.note}</div>}
                    </td>
                    <td className={`${td} w-40`}>
                      <div className="flex items-center gap-1">
                        <NumField
                          value={m.price}
                          step={1000}
                          min={0}
                          onChange={(v) => setPrice(m.id, v)}
                        />
                        <span className="text-muted">/{m.unit}</span>
                      </div>
                    </td>
                    <td className={`${td} whitespace-nowrap text-right`}>
                      {num(m.qty)} {m.unit}
                    </td>
                    <td className={`${td} whitespace-nowrap text-right`}>
                      {m.counted ? idr(m.subtotal) : <span className="text-muted">referensi</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <label className="w-40 text-xs">
            <span className="mb-1 block text-muted">Overhead & profit (%)</span>
            <NumField
              value={cost.overheadPct}
              step={1}
              min={0}
              max={100}
              onChange={(v) => onChange({ ...cost, overheadPct: v })}
            />
          </label>
          <label className="w-32 text-xs">
            <span className="mb-1 block text-muted">PPN (%)</span>
            <NumField
              value={cost.taxPct}
              step={1}
              min={0}
              max={100}
              onChange={(v) => onChange({ ...cost, taxPct: v })}
            />
          </label>
          <div className="ml-auto flex gap-2">
            <Btn
              size="sm"
              onClick={() => onChange(defaultCost())}
              title="Kembalikan semua harga ke nilai bawaan"
            >
              Kembalikan harga bawaan
            </Btn>
          </div>
        </div>
      </div>
    </section>
  );
}
