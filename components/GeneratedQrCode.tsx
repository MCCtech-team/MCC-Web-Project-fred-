"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

/**
 * `className` overrides the default box so a caller can make the code fluid --
 * the offering cards render their QR as `w-full max-w-[13rem]`, and the
 * attendance code sits beside them and has to match. `size` still drives the
 * rendered resolution; the class controls the displayed size.
 */
export function GeneratedQrCode({
  value,
  label,
  size = 180,
  className = "rounded-xl bg-white p-2"
}: {
  value: string;
  label: string;
  size?: number;
  className?: string;
}) {
  const [dataUrl, setDataUrl] = useState("");

  useEffect(() => {
    let active = true;
    // A phone cannot resolve "/checkin". Callers pass a path so no hostname has
    // to be hardcoded -- app/page.tsx carried a literal *.vercel.app URL, which
    // pointed every scanned code at the old deployment -- and the origin is
    // filled in here, where it is actually knowable.
    const target = value.startsWith("/") ? `${window.location.origin}${value}` : value;
    QRCode.toDataURL(target, {
      width: size,
      margin: 1,
      color: {
        dark: "#1f312f",
        light: "#ffffff"
      }
    }).then((url) => {
      if (active) setDataUrl(url);
    }).catch(() => {
      if (active) setDataUrl("");
    });
    return () => {
      active = false;
    };
  }, [size, value]);

  if (!dataUrl) {
    return <div className="grid place-items-center rounded-xl bg-white p-3 text-xs font-bold text-ink/55" style={{ width: size, height: size }}>Generating QR...</div>;
  }

  return <img src={dataUrl} alt={label} width={size} height={size} className={className} />;
}

export function downloadQrImage(value: string, filename: string) {
  QRCode.toDataURL(value, { width: 960, margin: 2 }).then((url) => {
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
  });
}
