import { useEffect, useState } from "react";
import { Cloud, CloudOff } from "lucide-react";

export default function StatusPill() {
  const [online, setOnline] = useState(navigator.onLine);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  return (
    <span className={`status-pill ${online ? "online" : "offline"}`}>
      {online ? <Cloud size={14} /> : <CloudOff size={14} />}
      {online ? "Online" : "Offline"}
    </span>
  );
}