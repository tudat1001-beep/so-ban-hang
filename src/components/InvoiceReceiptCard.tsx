import React, { useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { Copy, Check, Download, Share2, Printer } from 'lucide-react';
import { InvoiceComputed, StoreSettings } from '../types/models';
import { formatDateVN, formatVND, numberToVietnameseWords } from '../utils/format';

interface InvoiceReceiptCardProps {
  invoice: InvoiceComputed;
  settings: StoreSettings;
}

export const InvoiceReceiptCard: React.FC<InvoiceReceiptCardProps> = ({
  invoice,
  settings,
}) => {
  const receiptRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [copiedStk, setCopiedStk] = useState(false);

  const generatePngDataUrl = async (): Promise<string> => {
    if (!receiptRef.current) throw new Error('Không tìm thấy phiếu');
    return toPng(receiptRef.current, {
      cacheBust: true,
      pixelRatio: 2.5,
      backgroundColor: '#ffffff',
    });
  };

  const handleDownloadPng = async () => {
    try {
      setBusy(true);
      const dataUrl = await generatePngDataUrl();
      const link = document.createElement('a');
      link.download = `HoaDon_${invoice.customerName.replace(/\s+/g, '_')}_${invoice.date}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      alert('Không thể xuất ảnh: ' + (err instanceof Error ? err.message : 'Lỗi không xác định'));
    } finally {
      setBusy(false);
    }
  };

  const handleShare = async () => {
    try {
      setBusy(true);
      const dataUrl = await generatePngDataUrl();
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const file = new File(
        [blob],
        `HoaDon_${invoice.customerName.replace(/\s+/g, '_')}_${invoice.date}.png`,
        { type: 'image/png' }
      );

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `Hóa đơn - ${invoice.customerName}`,
          text: `Hóa đơn ngày ${formatDateVN(invoice.date)} - Còn lại: ${formatVND(invoice.remaining)}`,
          files: [file],
        });
      } else {
        // Fallback tải ảnh nếu trình duyệt desktop không hỗ trợ Web Share files
        const link = document.createElement('a');
        link.download = file.name;
        link.href = dataUrl;
        link.click();
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      alert('Chia sẻ không thành công, hãy dùng nút Tải ảnh PNG.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyStk = async () => {
    if (!settings.bankAccount) return;
    await navigator.clipboard.writeText(settings.bankAccount);
    setCopiedStk(true);
    setTimeout(() => setCopiedStk(false), 1800);
  };

  return (
    <div className="space-y-3">
      {/* Khung phiếu hóa đơn chuẩn để xuất PNG / in PDF */}
      <div
        ref={receiptRef}
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 text-slate-900 shadow-xs"
      >
        {/* Header cửa hàng */}
        <div className="border-b border-dashed border-slate-300 pb-3 text-center">
          <h3 className="text-base font-extrabold uppercase tracking-wide text-teal-800">
            {settings.name || 'CỬA HÀNG'}
          </h3>
          {settings.address && (
            <p className="mt-0.5 text-[11px] text-slate-600">{settings.address}</p>
          )}
          {settings.phone && (
            <p className="text-[11px] font-medium text-slate-700">ĐT: {settings.phone}</p>
          )}
          {(settings.bankName || settings.bankAccount) && (
            <div className="mt-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-700">
              <span className="font-semibold">{settings.bankName}</span>
              {settings.bankAccount ? ` • STK: ${settings.bankAccount}` : ''}
              {settings.accountHolder ? ` • ${settings.accountHolder}` : ''}
            </div>
          )}
        </div>

        {/* Tiêu đề phiếu */}
        <div className="my-3 flex items-center justify-between text-xs">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-slate-400">Khách hàng</div>
            <div className="text-sm font-bold text-slate-900">{invoice.customerName}</div>
          </div>
          <div className="text-right">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">Ngày bán</div>
            <div className="font-semibold text-slate-800">{formatDateVN(invoice.date)}</div>
          </div>
        </div>

        {/* Bảng mặt hàng */}
        <div className="overflow-hidden rounded-xl border border-slate-200">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-[11px] font-semibold text-slate-600">
                <th className="px-2 py-2 text-left">Mặt hàng</th>
                <th className="px-1.5 py-2 text-center">SL</th>
                <th className="px-2 py-2 text-right">Đơn giá</th>
                <th className="px-2 py-2 text-right">Thành tiền</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoice.items.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-2 py-4 text-center text-slate-400">
                    Chưa có mặt hàng nào
                  </td>
                </tr>
              ) : (
                invoice.items.map((item, idx) => (
                  <tr key={item.id}>
                    <td className="px-2 py-2 font-medium text-slate-800">
                      <span className="mr-1 text-[10px] text-slate-400">{idx + 1}.</span>
                      {item.productName}
                    </td>
                    <td className="px-1.5 py-2 text-center text-slate-700">{item.quantity}</td>
                    <td className="px-2 py-2 text-right text-slate-600">
                      {formatVND(item.sellPrice, false)}
                    </td>
                    <td className="px-2 py-2 text-right font-semibold text-slate-900">
                      {formatVND(item.sellPrice * item.quantity, false)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Tổng hợp tiền */}
        <div className="mt-3 space-y-1.5 border-t border-dashed border-slate-300 pt-3 text-xs">
          <div className="flex justify-between text-slate-600">
            <span>Tổng tiền hàng:</span>
            <span className="font-semibold text-slate-900">{formatVND(invoice.totalAmount)}</span>
          </div>
          {invoice.previousDebt > 0 && (
            <div className="flex justify-between text-slate-600">
              <span>
                Nợ cũ{invoice.previousDebtDate ? ` (${invoice.previousDebtDate})` : ''}:
              </span>
              <span className="font-semibold text-amber-700">
                {formatVND(invoice.previousDebt)}
              </span>
            </div>
          )}
          <div className="flex justify-between text-slate-600">
            <span>Đã thanh toán:</span>
            <span className="font-semibold text-emerald-700">
              {formatVND(invoice.paidAmount)}
            </span>
          </div>
          <div className="flex items-baseline justify-between border-t border-slate-200 pt-2 text-sm">
            <span className="font-bold text-slate-800">Còn lại:</span>
            <span
              className={`text-base font-extrabold ${
                invoice.remaining > 0 ? 'text-rose-600' : 'text-emerald-700'
              }`}
            >
              {formatVND(invoice.remaining)}
            </span>
          </div>
          <p className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] italic text-slate-600">
            Bằng chữ: <span className="font-medium text-slate-800">{numberToVietnameseWords(invoice.remaining)}</span>
          </p>
          {invoice.note && (
            <p className="text-[11px] text-slate-500">Ghi chú: {invoice.note}</p>
          )}
        </div>
      </div>

      {/* Thanh nút thao tác nhanh gửi Zalo / tải ảnh / in */}
      <div className="no-print grid grid-cols-3 gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={handleShare}
          className="flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3 py-2.5 text-xs font-semibold text-white shadow-xs active:scale-[0.98] disabled:opacity-60"
        >
          <Share2 className="h-4 w-4" />
          <span>Gửi Zalo</span>
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={handleDownloadPng}
          className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 shadow-xs active:scale-[0.98] disabled:opacity-60"
        >
          <Download className="h-4 w-4" />
          <span>Tải PNG</span>
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 shadow-xs active:scale-[0.98]"
        >
          <Printer className="h-4 w-4" />
          <span>In / PDF</span>
        </button>
      </div>

      {settings.bankAccount && (
        <button
          type="button"
          onClick={handleCopyStk}
          className="no-print flex w-full items-center justify-center gap-2 rounded-xl border border-teal-200 bg-teal-50/70 px-3 py-2 text-xs font-medium text-teal-800 active:scale-[0.99]"
        >
          {copiedStk ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          <span>
            {copiedStk
              ? 'Đã copy số tài khoản!'
              : `Copy STK: ${settings.bankAccount} (${settings.bankName})`}
          </span>
        </button>
      )}
    </div>
  );
};
