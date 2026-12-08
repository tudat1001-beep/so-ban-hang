import React, { useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { Copy, Check, Download, Share2, Printer } from 'lucide-react';
import { InvoiceComputed, StoreSettings } from '../types/models';
import { formatDateVN, formatVND, numberToVietnameseWords } from '../utils/format';

interface InvoiceReceiptCardProps {
  invoice: InvoiceComputed;
  settings: StoreSettings;
  hideActions?: boolean;
}

export const InvoiceReceiptCard: React.FC<InvoiceReceiptCardProps> = ({
  invoice,
  settings,
  hideActions = false,
}) => {
  const receiptRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [copiedStk, setCopiedStk] = useState(false);

  const generatePngDataUrl = async (): Promise<string> => {
    if (!receiptRef.current) throw new Error('Không tìm thấy phiếu');
    const opts = {
      cacheBust: true,
      pixelRatio: 2.5,
      backgroundColor: '#ffffff',
    };
    // Gọi warm-up giúp iOS Safari render đủ font/border ngay lần đầu
    await toPng(receiptRef.current, opts);
    return toPng(receiptRef.current, opts);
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
    <div className="space-y-2.5">
      {/* Khung phiếu hóa đơn nền trắng, kẻ ô lưới sắc nét giống mẫu AppSheet */}
      <div
        ref={receiptRef}
        className="w-full overflow-hidden border border-slate-300 bg-white p-2.5 text-slate-950 shadow-xs box-border"
      >
        {/* Thông tin cửa hàng + STK */}
        <div className="text-center">
          <div className="text-xs font-extrabold uppercase text-slate-900">
            {settings.name || 'CỬA HÀNG'}
          </div>
          {(settings.address || settings.phone) && (
            <div className="text-[10px] text-slate-600">
              {settings.address}
              {settings.address && settings.phone ? ' • ' : ''}
              {settings.phone ? `ĐT: ${settings.phone}` : ''}
            </div>
          )}
          {(settings.bankName || settings.bankAccount) && (
            <div className="text-[10px] font-semibold text-slate-800">
              {settings.bankName}
              {settings.bankAccount ? ` - STK: ${settings.bankAccount}` : ''}
              {settings.accountHolder ? ` (${settings.accountHolder})` : ''}
            </div>
          )}
        </div>

        <div className="my-2 border-t border-dashed border-slate-400" />

        {/* Ngày bán & Tên KH */}
        <div className="mb-1.5 space-y-0.5 text-xs font-bold text-slate-950">
          <div>Ngày bán: {formatDateVN(invoice.date)}</div>
          <div>Tên KH: {invoice.customerName}</div>
        </div>

        {/* Bảng kẻ ô lưới đầy đủ giống mẫu, cột số tự vừa khít không tràn ra ngoài */}
        <table className="w-full border-collapse border border-slate-500 text-[10px] tabular-nums">
          <thead>
            <tr className="bg-white font-bold text-slate-950">
              <th className="w-1 whitespace-nowrap border border-slate-500 px-1 py-1 text-center">
                Ngày
              </th>
              <th className="border border-slate-500 px-1 py-1 text-left">
                Tên mặt hàng
              </th>
              <th className="w-1 whitespace-nowrap border border-slate-500 px-1 py-1 text-center">
                SL
              </th>
              <th className="w-1 whitespace-nowrap border border-slate-500 px-1 py-1 text-right">
                Đơn giá
              </th>
              <th className="w-1 whitespace-nowrap border border-slate-500 px-1 py-1 text-right">
                Thành tiền
              </th>
            </tr>
          </thead>
          <tbody>
            {invoice.items.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="border border-slate-500 px-2 py-3 text-center text-slate-400"
                >
                  Chưa có mặt hàng nào
                </td>
              </tr>
            ) : (
              invoice.items.map((item) => (
                <tr key={item.id}>
                  <td className="whitespace-nowrap border border-slate-500 px-1 py-1 text-center text-[9.5px] text-slate-700">
                    {formatDateVN(item.date || invoice.date).slice(0, 5)}
                  </td>
                  <td className="border border-slate-500 px-1 py-1 font-medium text-slate-950 break-words">
                    {item.productName}
                  </td>
                  <td className="whitespace-nowrap border border-slate-500 px-1 py-1 text-center font-medium text-slate-950">
                    {item.quantity}
                  </td>
                  <td className="whitespace-nowrap border border-slate-500 px-1 py-1 text-right text-slate-900">
                    {formatVND(item.sellPrice, false)}
                  </td>
                  <td className="whitespace-nowrap border border-slate-500 px-1 py-1 text-right font-bold text-red-600">
                    {formatVND(item.sellPrice * item.quantity, false)}
                  </td>
                </tr>
              ))
            )}

            {/* 4 dòng tổng kết liền trong bảng lưới */}
            <tr>
              <td
                colSpan={4}
                className="border border-slate-500 px-1 py-1 font-bold text-red-600"
              >
                Thành tiền:
              </td>
              <td className="whitespace-nowrap border border-slate-500 px-1 py-1 text-right font-bold text-slate-950">
                {formatVND(invoice.totalAmount, false)}
              </td>
            </tr>
            <tr>
              <td
                colSpan={4}
                className="border border-slate-500 px-1 py-1 font-bold text-red-600"
              >
                Nợ cũ{invoice.previousDebtDate ? ` (${invoice.previousDebtDate})` : ''}:
              </td>
              <td className="whitespace-nowrap border border-slate-500 px-1 py-1 text-right font-medium text-slate-800">
                {formatVND(invoice.previousDebt, false)}
              </td>
            </tr>
            <tr>
              <td
                colSpan={4}
                className="border border-slate-500 px-1 py-1 font-bold text-red-600"
              >
                Đã thanh toán:
              </td>
              <td className="whitespace-nowrap border border-slate-500 px-1 py-1 text-right font-medium text-slate-800">
                {formatVND(invoice.paidAmount, false)}
              </td>
            </tr>
            <tr>
              <td
                colSpan={4}
                className="border border-slate-500 px-1 py-1 font-extrabold text-red-600"
              >
                Còn nợ lại:
              </td>
              <td className="whitespace-nowrap border border-slate-500 px-1 py-1 text-right font-extrabold text-red-600">
                {formatVND(invoice.remaining, false)}
              </td>
            </tr>
          </tbody>
        </table>

        {/* Bằng chữ */}
        <div className="mt-1.5 text-[11px] font-bold text-slate-900">
          Bằng chữ: {numberToVietnameseWords(invoice.remaining)}
        </div>
        {invoice.note && (
          <div className="mt-0.5 text-[10px] text-slate-600">Ghi chú: {invoice.note}</div>
        )}
      </div>

      {/* Thanh nút thao tác nhanh gửi Zalo / tải ảnh / in */}
      {!hideActions && (
        <>
          <div className="no-print grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleShare}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3 py-2 text-xs font-semibold text-white shadow-xs active:scale-[0.98] disabled:opacity-60"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>Gửi Zalo</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleDownloadPng}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs active:scale-[0.98] disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Tải PNG</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs active:scale-[0.98]"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>In / PDF</span>
            </button>
          </div>

          {settings.bankAccount && (
            <button
              type="button"
              onClick={handleCopyStk}
              className="no-print flex w-full items-center justify-center gap-2 rounded-xl border border-teal-200 bg-teal-50/70 px-3 py-1.5 text-xs font-medium text-teal-800 active:scale-[0.99]"
            >
              {copiedStk ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>
                {copiedStk
                  ? 'Đã copy số tài khoản!'
                  : `Copy STK: ${settings.bankAccount} (${settings.bankName})`}
              </span>
            </button>
          )}
        </>
      )}
    </div>
  );
};
