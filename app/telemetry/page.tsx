"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { Button } from "primereact/button";
import { InputNumber } from "primereact/inputnumber";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Card } from "primereact/card";

const API_BASE = process.env.NEXT_PUBLIC_ELORYKS_BACKEND_API_BASE_URL as string;

type Telemetry = {
    telemetryId: number;
    vehicleId: number;
    latitude: number;
    longitude: number;
    speedKph: number;
    measuredAt: string;
    receivedAt: string;
    messageId: string;
};

type Alert = {
    alertId: number;
    vehicleId: number;
    alertType: string;
    detail: string;
    createdAt: string;
    telemetryId: number | null;
};

function authHeaders(email: string, pwd: string): HeadersInit {
    const token = Buffer.from(`${email}:${pwd}`).toString("base64");
    return {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Basic ${token}`,
    };
}

async function postTelemetry(email: string, pwd: string) {
    const body = {
        vehicleId: 1000 + Math.floor(Math.random() * 50),
        latitude: 49.19 + Math.random() * 0.05,
        longitude: 16.61 + Math.random() * 0.05,
        speedKph: Math.floor(Math.random() * 140),
        measuredAt: new Date().toISOString(),
    };
    const res = await fetch(`${API_BASE}/telemetry`, {
        method: "POST",
        headers: authHeaders(email, pwd),
        body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`POST /telemetry → ${res.status}`);
    return res.json();
}

async function fetchList<T>(path: string, email: string, pwd: string): Promise<T[]> {
    const res = await fetch(`${API_BASE}${path}`, { headers: authHeaders(email, pwd) });
    if (!res.ok) throw new Error(`GET ${path} → ${res.status}`);
    return res.json();
}

export default function TelemetryPage() {
    const { data: session } = useSession();
    // @ts-ignore
    const email = session?.user?.email as string | undefined;
    // @ts-ignore
    const pwd = session?.user?.pwd as string | undefined;

    const [count, setCount] = useState<number>(20);
    const [busy, setBusy] = useState(false);
    const [lastSent, setLastSent] = useState<number | null>(null);
    const [error, setError] = useState<string | null>(null);

    const [telemetry, setTelemetry] = useState<Telemetry[]>([]);
    const [alerts, setAlerts] = useState<Alert[]>([]);

    async function refresh() {
        if (!email || !pwd) return;
        try {
            const [t, a] = await Promise.all([
                fetchList<Telemetry>("/telemetry/recent?limit=20", email, pwd),
                fetchList<Alert>("/alerts/recent?limit=20", email, pwd),
            ]);
            setTelemetry(t);
            setAlerts(a);
            setError(null);
        } catch (e: any) {
            setError(e.message);
        }
    }

    useEffect(() => {
        refresh();
        const id = setInterval(refresh, 3000);
        return () => clearInterval(id);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [email, pwd]);

    async function sendBurst() {
        if (!email || !pwd) return;
        setBusy(true);
        setError(null);
        try {
            const n = Math.max(1, Math.min(count, 200));
            await Promise.all(Array.from({ length: n }, () => postTelemetry(email, pwd)));
            setLastSent(n);
            setTimeout(refresh, 800);
        } catch (e: any) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="p-3" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <Card title="Async telemetry ingestion (HW3)">
                <p style={{ marginTop: 0 }}>
                    Each <strong>Send burst</strong> click POSTs <em>N</em> telemetry messages to the backend.
                    The backend immediately enqueues each to <strong>Azure Service Bus</strong> and returns
                    <code> 202 Accepted</code>. An Azure Function (queue-triggered) persists the rows below
                    and raises an <strong>OVERSPEED</strong> alert when speed&nbsp;&gt;&nbsp;90&nbsp;kph.
                </p>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <span>Burst size:</span>
                    <InputNumber value={count} onValueChange={(e) => setCount(e.value ?? 20)} min={1} max={200} />
                    <Button label={busy ? "Sending…" : "Send burst"} icon="pi pi-send" disabled={busy || !email} onClick={sendBurst} />
                    {lastSent !== null && <span>Queued {lastSent} message(s)</span>}
                </div>
                {error && <div style={{ color: "#c62828", marginTop: 8 }}>{error}</div>}
                {!email && <div style={{ color: "#c62828", marginTop: 8 }}>You must be logged in to send telemetry.</div>}
            </Card>

            <Card title="Recent alerts">
                <DataTable value={alerts} size="small" emptyMessage="No alerts yet">
                    <Column field="alertId" header="ID" />
                    <Column field="vehicleId" header="Vehicle" />
                    <Column field="alertType" header="Type" />
                    <Column field="detail" header="Detail" />
                    <Column field="createdAt" header="Created" />
                </DataTable>
            </Card>

            <Card title="Recent telemetry (persisted by the Function)">
                <DataTable value={telemetry} size="small" emptyMessage="No telemetry yet">
                    <Column field="telemetryId" header="ID" />
                    <Column field="vehicleId" header="Vehicle" />
                    <Column field="speedKph" header="Speed (kph)" />
                    <Column field="latitude" header="Lat" />
                    <Column field="longitude" header="Lng" />
                    <Column field="measuredAt" header="Measured" />
                    <Column field="receivedAt" header="Received" />
                </DataTable>
            </Card>
        </div>
    );
}
