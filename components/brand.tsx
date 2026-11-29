import { ShieldCheck } from "lucide-react";

export default function BrandMark() {
  return (
    <div className="brand-lockup">
      <div className="brand-emblem"><ShieldCheck size={27} strokeWidth={1.7} /></div>
      <div className="brand-wordmark"><strong>CLAVIS</strong><span>LEGAL TECH</span></div>
    </div>
  );
}