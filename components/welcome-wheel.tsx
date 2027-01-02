"use client";

import { useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";

const prizes = [1000, 0, 1000, 0, 10000, 1000, 0, 1000, 0, 1000] as const;
const colors = ["#1c4f86", "#102b4a", "#2678bd", "#102b4a", "#d6ad55", "#1c4f86", "#102b4a", "#2678bd", "#102b4a", "#1c4f86"];

function sectorPath(index: number) {
  const start = (index * 36 - 90) * Math.PI / 180;
  const end = ((index + 1) * 36 - 90) * Math.PI / 180;
  const x1 = 200 + 184 * Math.cos(start);
  const y1 = 200 + 184 * Math.sin(start);
  const x2 = 200 + 184 * Math.cos(end);
  const y2 = 200 + 184 * Math.sin(end);
  return \`M 200 200 L \${x1} \${y1} A 184 184 0 0 1 \${x2} \${y2} Z\`;
}

function sectorLabel(index: number) {
  const angle = (index * 36 + 18 - 90) * Math.PI / 180;
  return { x: 200 + 126 * Math.cos(angle), y: 200 + 126 * Math.sin(angle), angle: index * 36 + 18 };
}

type Props = { open: boolean; onClose: () => void; onBalance: (balance: number) => void };

export default function WelcomeWheel({ open, onClose, onBalance }: Props) {
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [hasSpun, setHasSpun] = useState(false);
  const [prize, setPrize] = useState<number | null>(null);
  const [claimState, setClaimState] = useState<"idle" | "claimed" | "login" | "again" | "used" | "error">("idle");
  const [message, setMessage] = useState("");

  if (!open) return null;

  const spin = async () => {
    if (spinning || hasSpun) return;
    setMessage("");
    setClaimState("idle");
    try { localStorage.setItem("setta-welcome-wheel-dismissed", "1"); } catch { /* The wheel still works without browser storage. */ }
    setSpinning(true);
    try {
      const response = await fetch("/api/promotions/spin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "spin" }),
      });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 409) {
          setClaimState("used");
          setHasSpun(true);
          setSpinning(false);
          setMessage(data.error || "Your welcome spin has already been used.");
          return;
        }
        throw new Error(data.error || "The wheel could not spin. Please try again.");
      }
      const index = Number(data.segmentIndex);
      if (!Number.isInteger(index) || index < 0 || index >= prizes.length) throw new Error("The wheel returned an invalid result.");
      const targetAngle = 360 - (index * 36 + 18);
      setRotation(value => value + 360 * 6 + targetAngle);
      setHasSpun(true);
      window.setTimeout(async () => {
        setSpinning(false);
        setPrize(Number(data.prize));
        if (Number(data.prize) <= 0) {
          setClaimState("again");
          return;
        }
        try {
          const claim = await fetch("/api/promotions/spin", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "claim" }),
          });
          const claimData = await claim.json();
          if (claim.ok && typeof claimData.balance === "number") {
            onBalance(claimData.balance);
            setClaimState("claimed");
          } else if (claim.status === 401) {
            setClaimState("login");
          } else if (claim.status === 409) {
            setClaimState("used");
          } else {
            setMessage(claimData.error || "Your reward is ready, but could not be claimed yet.");
            setClaimState("error");
          }
        } catch {
          setMessage("Your reward is ready, but we could not reach the wallet. Please try again.");
          setClaimState("error");
        }
      }, 5600);
    } catch (error) {
      setSpinning(false);
      if (claimState !== "used") setClaimState("error");
      setMessage(error instanceof Error ? error.message : "The wheel could not spin.");
    }
  };

  const prizeText = prize === 10000 ? "10,000 SC" : prize === 1000 ? "1,000 SC" : "Try again";

  return (
    <div className="ss-wheel-overlay" role="dialog" aria-modal="true" aria-labelledby="ss-wheel-title">
      <section className="ss-wheel-modal">
        <button className="ss-wheel-close" onClick={onClose} aria-label="Close welcome wheel"><X size={19}/></button>
        <span className="ss-wheel-kicker">WELCOME TO SETTA</span>
        <h2 id="ss-wheel-title">A little something to get started.</h2>
        <p className="ss-wheel-intro">Spin the wheel for a chance to claim promotional Setta Credits.</p>
        <div className="ss-wheel-wrap">
          <span className="ss-wheel-pointer" aria-hidden="true"/>
          <div className="ss-wheel-rotor" style={{ transform: \`rotate(\${rotation}deg)\`, transition: spinning ? "transform 5.5s cubic-bezier(.12,.72,.12,1)" : "none" }}>
            <svg viewBox="0 0 400 400" role="img" aria-label="Prize wheel with Setta Credits and try again sections">
              {prizes.map((value, index) => {
                const label = sectorLabel(index);
                return (
                  <g key={index}>
                    <path d={sectorPath(index)} fill={colors[index]} stroke="#dbe9f5" strokeWidth="2"/>
                    <text x={label.x} y={label.y} fill={value === 10000 ? "#17283a" : "#f5f9ff"} fontSize={value === 10000 ? "15" : "12"} fontWeight="800" textAnchor="middle" dominantBaseline="middle" transform={\`rotate(\${label.angle} \${label.x} \${label.y})\`}>
                      {value === 0 ? "TRY AGAIN" : value === 10000 ? "10,000 SC" : "1,000 SC"}
                    </text>
                  </g>
                );
              })}
              <circle cx="200" cy="200" r="42" fill="#f4f7fb" stroke="#0c2037" strokeWidth="7"/>
              <text x="200" y="207" fill="#123b65" fontSize="26" fontWeight="900" textAnchor="middle">S</text>
            </svg>
          </div>
        </div>
        {prize === null ? (
          <button className="ss-wheel-spin" onClick={spin} disabled={spinning || hasSpun}>{spinning ? "Spinning..." : "Spin the wheel"}</button>
        ) : (
          <div className="ss-wheel-result" aria-live="polite">
            <span>{prize > 0 ? "YOUR RESULT" : "NEXT TIME"}</span>
            <strong>{prizeText}</strong>
            {claimState === "claimed" && <p>Your {prizeText} promotional credits have been added to your Setta wallet.</p>}
            {claimState === "login" && <><p>Sign in or create an account to claim your reward.</p><div className="ss-wheel-auth"><Link href="/sign-in?callbackUrl=%2F%3FclaimSpin%3D1">Sign in</Link><Link href="/register?callbackUrl=%2F%3FclaimSpin%3D1">Sign up to claim</Link></div></>}
            {claimState === "again" && <p>No reward this time. Thanks for giving it a spin.</p>}
            {claimState === "used" && <p>This welcome reward has already been used on your account.</p>}
            {claimState === "error" && <p>{message}</p>}
          </div>
        )}
        {message && prize === null && <p className="ss-wheel-error" role="alert">{message}</p>}
        <p className="ss-wheel-terms">Promotional credits only, not cash and not withdrawable. Published chances: Try again 40%, 1,000 SC 50%, 10,000 SC 10%.</p>
      </section>
    </div>
  );
}
