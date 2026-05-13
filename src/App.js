import { useMemo, useState } from "react";

/**
 * Bike Fit Simulator (inseam-aware)
 * ------------------------------------------------------------
 * NEW:
 * - global rider inseam input
 * - automatic saddle height from inseam (Lemond-style): inseam * 0.883
 * - more realistic saddle position using seat tube angle
 * - recalculated saddle -> handlebar distances:
 *    - horizontal
 *    - vertical drop
 *    - diagonal distance
 *
 * Notes:
 * - This is still a simplified 2D model.
 * - It assumes saddle position lies on the seat tube axis.
 * - It does NOT include saddle rail fore-aft adjustment, saddle length,
 *   hood reach, handlebar reach, or stem angle.
 * - Great for relative frame comparison, not a substitute for full bike fit.
 */

const FRAME_DB = {
  look795M: {
    brand: "LOOK",
    model: "795 Blade RS",
    year: 2025,
    size: "M",
    stack: 545,
    reach: 386,
    headTubeAngle: 72.5,
    seatTubeAngle: 73.5,
    bgUrl:
      "https://www.lookcycle.com/media/cache/product_original/article/Iconic-Platinum-White/795-Blade-RS-Iconic-Platinum-Bike-packshot.jpg",
  },

  cerveloR354: {
    brand: "Cervélo",
    model: "R3",
    year: 2017,
    size: "54",
    stack: 545,
    reach: 378,
    headTubeAngle: 73.0,
    seatTubeAngle: 73.0,
    bgUrl:
      "https://d2yn9m4p3q9iyv.cloudfront.net/cervelo/2017/r3-ultegra-6800/thumbs/1000/60084.jpeg",
  },

  canyonUltimateM: {
    brand: "Canyon",
    model: "Ultimate",
    year: 2024,
    size: "M",
    stack: 546,
    reach: 390,
    headTubeAngle: 73.25,
    seatTubeAngle: 73.5,
    bgUrl:
      "https://bikes.fan/wp-content/uploads/bike_images/canyon-ultimate-cf-sl-8-aero-2024-1.jpeg",
  },

  specializedTarmac54: {
    brand: "Specialized",
    model: "Tarmac SL7",
    year: 2024,
    size: "54",
    stack: 544,
    reach: 387,
    headTubeAngle: 73.5,
    seatTubeAngle: 74.0,
    bgUrl:
      "https://d2yn9m4p3q9iyv.cloudfront.net/specialized/2024/tarmac-sl7-comp-shimano-105-di2/thumbs/1000/69fc7.webp",
  },

  cubeAgreeC62SLX53: {
    brand: "Cube",
    model: "Agree C:62 SLX",
    year: 2026,
    size: "53",
    stack: 543,
    reach: 383,
    headTubeAngle: 72.0,
    seatTubeAngle: 74.0,
    bgUrl:
      "https://www.fitstore24.com/media/images/org/616885-616885-7ce8a4cd626974db18932bd89696c457.jpg",
  },

  canyonEnduraceCFSLX2026S: {
    brand: "Canyon",
    model: "Endurace CF SLX Di2",
    year: 2026,
    size: "S",
    stack: 565,
    reach: 386,
    headTubeAngle: 71.8,
    seatTubeAngle: 73.5,
    bgUrl:
      "https://bikes.fan/wp-content/uploads/bike_images/canyon-endurace-cf-slx-8-di2-2026-7.jpeg",
  },

  wilierRapida2026S: {
    brand: "Wilier",
    model: "Rapida",
    year: 2026,
    size: "M",
    stack: 556,
    reach: 384.5,
    headTubeAngle: 71.3,
    seatTubeAngle: 75.0,
    bgUrl:
      "https://wilier-cdn.thron.com/delivery/public/image/wilier/4f66506e-0c58-4e65-8c4f-4c3f55b4ea18/dtfnfi/std/1200x800/rapida-weekend-white",
  },
};

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function saddleHeightFromInseam(inseamMm, factor = 0.883) {
  return inseamMm * factor;
}

function computeSaddlePositionMm(bike, inseamMm) {
  const saddleHeightMm = saddleHeightFromInseam(inseamMm);
  const staRad = ((bike.seatTubeAngle ?? 73.5) * Math.PI) / 180;

  // Seat tube rises upward and rearward from BB in side view
  const saddleX_mm = -Math.cos(staRad) * saddleHeightMm;
  const saddleY_mm = Math.sin(staRad) * saddleHeightMm;

  return {
    saddleHeightMm,
    saddleX_mm,
    saddleY_mm,
  };
}

function computeBarPositionMm(bike) {
  const barX_mm = bike.reach + bike.stem;
  const barY_mm = bike.stack + bike.spacer;

  return {
    barX_mm,
    barY_mm,
  };
}

function computeContactMetrics(bike, rider) {
  const { saddleHeightMm, saddleX_mm, saddleY_mm } = computeSaddlePositionMm(
    bike,
    rider.inseamMm
  );
  const { barX_mm, barY_mm } = computeBarPositionMm(bike);

  const saddleToBarHorizontalMm = barX_mm - saddleX_mm;
  const saddleToBarDropMm = saddleY_mm - barY_mm;
  const saddleToBarDistanceMm = Math.sqrt(
    saddleToBarHorizontalMm * saddleToBarHorizontalMm +
      saddleToBarDropMm * saddleToBarDropMm
  );

  return {
    saddleHeightMm,
    saddleX_mm,
    saddleY_mm,
    barX_mm,
    barY_mm,
    saddleToBarHorizontalMm,
    saddleToBarDropMm,
    saddleToBarDistanceMm,
  };
}

function FrameSelector({ value, onChange }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      style={styles.select}
    >
      {Object.entries(FRAME_DB).map(([key, f]) => (
        <option key={key} value={key}>
          {f.brand} {f.model} {f.year} – {f.size}
        </option>
      ))}
    </select>
  );
}

function NumberField({ label, value, onChange, min = 0, max = 300, step = 1 }) {
  return (
    <label style={styles.label}>
      <div style={styles.labelText}>{label}</div>
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => onChange(Number(e.target.value))}
        style={styles.input}
      />
    </label>
  );
}

function RangeField({
  label,
  value,
  onChange,
  min = 0,
  max = 1,
  step = 0.05,
  format,
}) {
  const shown = format ? format(value) : value;

  return (
    <label style={styles.label}>
      <div style={styles.labelText}>
        {label}: <b>{shown}</b>
      </div>
      <input
        type="range"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ width: "100%" }}
      />
    </label>
  );
}

function TextField({ label, value, onChange, placeholder }) {
  return (
    <label style={styles.label}>
      <div style={styles.labelText}>{label}</div>
      <input
        type="text"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        style={styles.input}
      />
    </label>
  );
}

function CheckboxField({ label, checked, onChange }) {
  return (
    <label
      style={{
        ...styles.label,
        display: "flex",
        alignItems: "center",
        gap: 10,
      }}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <div style={{ fontSize: 13 }}>{label}</div>
    </label>
  );
}

function RiderEditor({ rider, onChange }) {
  const saddleHeight = Math.round(
    saddleHeightFromInseam(rider.inseamMm, rider.saddleFactor)
  );

  return (
    <div style={styles.card}>
      <div style={styles.cardTitle}>Jazdec</div>

      <div style={styles.row2}>
        <NumberField
          label="Inseam (mm)"
          value={rider.inseamMm}
          min={650}
          max={1000}
          step={1}
          onChange={(v) =>
            onChange({ ...rider, inseamMm: clamp(v, 650, 1000) })
          }
        />
        <NumberField
          label="Inseam (cm)"
          value={(rider.inseamMm / 10).toFixed(1)}
          min={65}
          max={100}
          step={0.1}
          onChange={(v) =>
            onChange({
              ...rider,
              inseamMm: clamp(Math.round(v * 10), 650, 1000),
            })
          }
        />
      </div>

      <RangeField
        label="Koeficient výšky sedla"
        value={rider.saddleFactor}
        onChange={(v) =>
          onChange({ ...rider, saddleFactor: clamp(v, 0.86, 0.9) })
        }
        min={0.86}
        max={0.9}
        step={0.001}
        format={(x) => x.toFixed(3)}
      />

      <div style={styles.meta}>
        <div>
          Ideálna výška sedla (BB → saddle): <b>{saddleHeight}</b> mm
        </div>
      </div>

      <div style={styles.hint}>
        Predvolený vzorec je 0.883 × inseam. Môžeš ho jemne doladiť podľa toho,
        či chceš konzervatívnejší alebo agresívnejší fit.
      </div>
    </div>
  );
}

function BikeEditor({ bike, onChange, rider }) {
  const metrics = useMemo(
    () => computeContactMetrics(bike, rider),
    [bike, rider]
  );

  return (
    <div style={styles.card}>
      <div style={styles.cardTitle}>{bike.name}</div>

      <label style={styles.label}>
        <div style={styles.labelText}>Rám</div>
        <FrameSelector
          value={bike.frameKey}
          onChange={(key) => {
            const f = FRAME_DB[key];
            onChange({
              ...bike,
              frameKey: key,
              stack: f.stack,
              reach: f.reach,
              headTubeAngle: f.headTubeAngle,
              seatTubeAngle: f.seatTubeAngle,
              name: `${f.brand} ${f.model} (${f.size})`,
              bgUrl: f.bgUrl || "",
            });
          }}
        />
      </label>

      <div style={styles.row2}>
        <NumberField
          label="Predstavec (mm)"
          value={bike.stem}
          min={60}
          max={150}
          step={5}
          onChange={(v) => onChange({ ...bike, stem: clamp(v, 0, 300) })}
        />
        <NumberField
          label="Podložky (mm)"
          value={bike.spacer}
          min={0}
          max={60}
          step={5}
          onChange={(v) => onChange({ ...bike, spacer: clamp(v, 0, 200) })}
        />
      </div>

      <div style={styles.meta}>
        <div>
          Stack: <b>{bike.stack}</b> mm
        </div>
        <div>
          Reach: <b>{bike.reach}</b> mm
        </div>
        <div>
          HTA: <b>{bike.headTubeAngle ?? "—"}</b>°
        </div>
        <div>
          STA: <b>{bike.seatTubeAngle ?? "—"}</b>°
        </div>
      </div>

      <div style={styles.hr} />

      <div style={styles.sectionTitle}>Fit metriky podľa inseamu</div>

      <div style={styles.meta}>
        <div>
          Výška sedla: <b>{Math.round(metrics.saddleHeightMm)}</b> mm
        </div>
        <div>
          Sedlo → riadidlá (horizontal):{" "}
          <b>{Math.round(metrics.saddleToBarHorizontalMm)}</b> mm
        </div>
        <div>
          Sedlo → riadidlá (drop):{" "}
          <b>{Math.round(metrics.saddleToBarDropMm)}</b> mm
        </div>
        <div>
          Sedlo → riadidlá (diag):{" "}
          <b>{Math.round(metrics.saddleToBarDistanceMm)}</b> mm
        </div>
      </div>

      <div style={styles.hr} />

      <div style={styles.sectionTitle}>Pozadie (obrázok bicykla)</div>

      <CheckboxField
        label="Zobraziť pozadie"
        checked={bike.bgEnabled}
        onChange={(v) => onChange({ ...bike, bgEnabled: v })}
      />

      <TextField
        label="URL obrázka (môžeš prepísať vlastným)"
        value={bike.bgUrl}
        onChange={(v) => onChange({ ...bike, bgUrl: v })}
        placeholder="https://.../bike.jpg"
      />

      <div style={styles.row2}>
        <label style={styles.label}>
          <div style={styles.labelText}>Fit</div>
          <select
            value={bike.bgFit}
            onChange={(e) => onChange({ ...bike, bgFit: e.target.value })}
            style={styles.select}
          >
            <option value="contain">contain (celé)</option>
            <option value="cover">cover (vyplniť)</option>
          </select>
        </label>

        <RangeField
          label="Priehľadnosť"
          value={bike.bgOpacity}
          onChange={(v) => onChange({ ...bike, bgOpacity: clamp(v, 0, 1) })}
          min={0}
          max={1}
          step={0.05}
          format={(x) => x.toFixed(2)}
        />
      </div>

      <div style={styles.row3}>
        <RangeField
          label="Scale"
          value={bike.bgScale}
          onChange={(v) => onChange({ ...bike, bgScale: clamp(v, 0.4, 2.0) })}
          min={0.4}
          max={2.0}
          step={0.05}
          format={(x) => x.toFixed(2)}
        />
        <RangeField
          label="Offset X"
          value={bike.bgOffsetX}
          onChange={(v) => onChange({ ...bike, bgOffsetX: Math.round(v) })}
          min={-200}
          max={200}
          step={5}
          format={(x) => `${Math.round(x)} px`}
        />
        <RangeField
          label="Offset Y"
          value={bike.bgOffsetY}
          onChange={(v) => onChange({ ...bike, bgOffsetY: Math.round(v) })}
          min={-200}
          max={200}
          step={5}
          format={(x) => `${Math.round(x)} px`}
        />
      </div>

      <div style={styles.hint}>
        Ak sa obrázok nezobrazí, býva to blokované „hotlinkingom“ alebo zdrojom.
        Vtedy len vlož iné URL (napr. z tvojho Drive/OneDrive linku alebo iného
        shopu).
      </div>
    </div>
  );
}

function computePose(bike, rider) {
  // origin = BB (bottom bracket) in simplified 2D view
  const originX = 210;
  const originY = 225;

  const {
    saddleHeightMm,
    saddleX_mm,
    saddleY_mm,
    barX_mm,
    barY_mm,
    saddleToBarHorizontalMm,
    saddleToBarDropMm,
    saddleToBarDistanceMm,
  } = computeContactMetrics(
    {
      ...bike,
      // allow custom factor from rider settings
    },
    {
      inseamMm: rider.inseamMm,
      saddleFactor: rider.saddleFactor,
    }
  );

  // IMPORTANT:
  // computeContactMetrics uses saddleHeightFromInseam with default factor 0.883,
  // so here we override directly for custom factor:
  const saddleHeightCustom = rider.inseamMm * rider.saddleFactor;
  const staRad = ((bike.seatTubeAngle ?? 73.5) * Math.PI) / 180;
  const saddleX_custom = -Math.cos(staRad) * saddleHeightCustom;
  const saddleY_custom = Math.sin(staRad) * saddleHeightCustom;

  const barX_actual = bike.reach + bike.stem;
  const barY_actual = bike.stack + bike.spacer;

  const seatX = originX + saddleX_custom / 3;
  const seatY = originY - saddleY_custom / 3;

  const barX = originX + barX_actual / 3;
  const barY = originY - barY_actual / 3;

  // rider skeleton
  const hipX = seatX + 4;
  const hipY = seatY + 6;

  const handX = barX;
  const handY = barY;

  const shoulderX = hipX + (handX - hipX) * 0.55;
  const shoulderY = hipY + (handY - hipY) * 0.55;

  const drop_mm = saddleY_custom - barY_actual;
  const reachTotal_mm = Math.max(1, barX_actual - saddleX_custom);

  const torsoAngleDeg = Math.round(
    (Math.atan(drop_mm / reachTotal_mm) * 180) / Math.PI
  );

  let posture = "komfortný";
  if (torsoAngleDeg < 45) posture = "race / agresívny";
  else if (torsoAngleDeg < 50) posture = "športový";

  return {
    originX,
    originY,
    seatX,
    seatY,
    barX,
    barY,
    hipX,
    hipY,
    shoulderX,
    shoulderY,
    handX,
    handY,
    torsoAngleDeg,
    posture,

    saddleHeightMm: saddleHeightCustom,
    saddleX_mm: saddleX_custom,
    saddleY_mm: saddleY_custom,
    barX_mm: barX_actual,
    barY_mm: barY_actual,
    drop_mm,
    reachTotal_mm,
    saddleToBarHorizontalMm: reachTotal_mm,
    saddleToBarDropMm: drop_mm,
    saddleToBarDistanceMm: Math.sqrt(
      reachTotal_mm * reachTotal_mm + drop_mm * drop_mm
    ),
  };
}

function PoseView({ bike, rider, color }) {
  const pose = useMemo(() => computePose(bike, rider), [bike, rider]);

  const preserveAspectRatio =
    bike.bgFit === "cover" ? "xMidYMid slice" : "xMidYMid meet";

  const tX = bike.bgOffsetX || 0;
  const tY = bike.bgOffsetY || 0;
  const s = bike.bgScale || 1;

  const cx = 210;
  const cy = 140;
  const bgTransform = `translate(${tX} ${tY}) translate(${cx} ${cy}) scale(${s}) translate(${-cx} ${-cy})`;

  return (
    <div style={styles.poseWrap}>
      <svg width="420" height="280" style={styles.svg} viewBox="0 0 420 280">
        {bike.bgEnabled && bike.bgUrl?.trim() ? (
          <>
            <image
              href={bike.bgUrl.trim()}
              x="0"
              y="0"
              width="420"
              height="280"
              opacity={bike.bgOpacity}
              preserveAspectRatio={preserveAspectRatio}
              transform={bgTransform}
            />
            <rect
              x="0"
              y="0"
              width="420"
              height="280"
              fill="white"
              opacity="0.22"
            />
          </>
        ) : null}

        {/* Origin (BB) */}
        <circle cx={pose.originX} cy={pose.originY} r={4} fill="#111" />

        {/* Bike lines */}
        <line
          x1={pose.originX}
          y1={pose.originY}
          x2={pose.seatX}
          y2={pose.seatY}
          stroke={color}
          strokeWidth="3"
        />
        <line
          x1={pose.originX}
          y1={pose.originY}
          x2={pose.barX}
          y2={pose.barY}
          stroke={color}
          strokeWidth="3"
        />

        {/* Rider skeleton */}
        <line
          x1={pose.hipX}
          y1={pose.hipY}
          x2={pose.shoulderX}
          y2={pose.shoulderY}
          stroke="#16a34a"
          strokeWidth="3"
        />
        <line
          x1={pose.shoulderX}
          y1={pose.shoulderY}
          x2={pose.handX}
          y2={pose.handY}
          stroke="#16a34a"
          strokeWidth="3"
        />
        <circle cx={pose.hipX} cy={pose.hipY} r={4} fill="#16a34a" />
        <circle cx={pose.shoulderX} cy={pose.shoulderY} r={4} fill="#16a34a" />
        <circle cx={pose.handX} cy={pose.handY} r={3.5} fill="#16a34a" />

        {/* Guides */}
        <line
          x1={pose.seatX}
          y1={pose.seatY}
          x2={pose.barX}
          y2={pose.seatY}
          stroke="#e5e7eb"
          strokeWidth="1"
        />
        <line
          x1={pose.barX}
          y1={pose.seatY}
          x2={pose.barX}
          y2={pose.barY}
          stroke="#e5e7eb"
          strokeWidth="1"
        />
      </svg>

      <div style={styles.poseInfo}>
        <div style={styles.poseTitle}>{bike.name}</div>
        <div>
          Uhol trupu: <b>{pose.torsoAngleDeg}°</b> – {pose.posture}
        </div>
        <div style={styles.poseSub}>
          Výška sedla: <b>{Math.round(pose.saddleHeightMm)}</b> mm
        </div>
        <div style={styles.poseSub}>
          Sedlo → riadidlá (horizontal):{" "}
          <b>{Math.round(pose.saddleToBarHorizontalMm)}</b> mm
        </div>
        <div style={styles.poseSub}>
          Sedlo → riadidlá (drop): <b>{Math.round(pose.saddleToBarDropMm)}</b>{" "}
          mm
        </div>
        <div style={styles.poseSub}>
          Sedlo → riadidlá (diag):{" "}
          <b>{Math.round(pose.saddleToBarDistanceMm)}</b> mm
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [rider, setRider] = useState({
    inseamMm: 800, // 80 cm
    saddleFactor: 0.883,
  });

  const [bikeA, setBikeA] = useState(() => {
    const f = FRAME_DB.look795M;
    return {
      frameKey: "look795M",
      name: `${f.brand} ${f.model} (${f.size})`,
      stack: f.stack,
      reach: f.reach,
      headTubeAngle: f.headTubeAngle,
      seatTubeAngle: f.seatTubeAngle,
      stem: 110,
      spacer: 15,
      bgEnabled: true,
      bgUrl: f.bgUrl,
      bgOpacity: 0.35,
      bgFit: "contain",
      bgScale: 1.0,
      bgOffsetX: 0,
      bgOffsetY: 0,
    };
  });

  const [bikeB, setBikeB] = useState(() => {
    const f = FRAME_DB.canyonEnduraceCFSLX2026S;
    return {
      frameKey: "canyonEnduraceCFSLX2026S",
      name: `${f.brand} ${f.model} (${f.size})`,
      stack: f.stack,
      reach: f.reach,
      headTubeAngle: f.headTubeAngle,
      seatTubeAngle: f.seatTubeAngle,
      stem: 110,
      spacer: 20,
      bgEnabled: true,
      bgUrl: f.bgUrl,
      bgOpacity: 0.35,
      bgFit: "contain",
      bgScale: 1.0,
      bgOffsetX: 0,
      bgOffsetY: 0,
    };
  });

  const metricsA = useMemo(() => {
    const saddleHeightMm = rider.inseamMm * rider.saddleFactor;
    const staRad = ((bikeA.seatTubeAngle ?? 73.5) * Math.PI) / 180;
    const saddleX_mm = -Math.cos(staRad) * saddleHeightMm;
    const saddleY_mm = Math.sin(staRad) * saddleHeightMm;
    const barX_mm = bikeA.reach + bikeA.stem;
    const barY_mm = bikeA.stack + bikeA.spacer;
    const horizontal = barX_mm - saddleX_mm;
    const drop = saddleY_mm - barY_mm;
    const diagonal = Math.sqrt(horizontal * horizontal + drop * drop);

    return {
      saddleHeightMm,
      horizontal,
      drop,
      diagonal,
    };
  }, [bikeA, rider]);

  const metricsB = useMemo(() => {
    const saddleHeightMm = rider.inseamMm * rider.saddleFactor;
    const staRad = ((bikeB.seatTubeAngle ?? 73.5) * Math.PI) / 180;
    const saddleX_mm = -Math.cos(staRad) * saddleHeightMm;
    const saddleY_mm = Math.sin(staRad) * saddleHeightMm;
    const barX_mm = bikeB.reach + bikeB.stem;
    const barY_mm = bikeB.stack + bikeB.spacer;
    const horizontal = barX_mm - saddleX_mm;
    const drop = saddleY_mm - barY_mm;
    const diagonal = Math.sqrt(horizontal * horizontal + drop * drop);

    return {
      saddleHeightMm,
      horizontal,
      drop,
      diagonal,
    };
  }, [bikeB, rider]);

  const deltaReachToBars = Math.round(
    bikeA.reach + bikeA.stem - (bikeB.reach + bikeB.stem)
  );
  const deltaStackToBars = Math.round(
    bikeA.stack + bikeA.spacer - (bikeB.stack + bikeB.spacer)
  );

  const deltaSaddleToBarHorizontal = Math.round(
    metricsA.horizontal - metricsB.horizontal
  );
  const deltaSaddleToBarDrop = Math.round(metricsA.drop - metricsB.drop);
  const deltaSaddleToBarDiagonal = Math.round(
    metricsA.diagonal - metricsB.diagonal
  );

  return (
    <div style={styles.app}>
      <h2 style={styles.h2}>
        Bike Fit – simulácia posedu + jazdec + obrázok bicykla v pozadí
      </h2>

      <div style={{ marginBottom: 16 }}>
        <RiderEditor rider={rider} onChange={setRider} />
      </div>

      <div style={styles.grid2}>
        <BikeEditor bike={bikeA} onChange={setBikeA} rider={rider} />
        <BikeEditor bike={bikeB} onChange={setBikeB} rider={rider} />
      </div>

      <div style={styles.grid2}>
        <PoseView bike={bikeA} rider={rider} color="#2563eb" />
        <PoseView bike={bikeB} rider={rider} color="#dc2626" />
      </div>

      <div style={styles.delta}>
        <div>
          <b>Rozdiel (A – B) k riadidlám</b>
        </div>

        <div style={{ marginTop: 6 }}>
          Δ Frame Reach + stem: <b>{deltaReachToBars}</b> mm
        </div>
        <div>
          Δ Frame Stack + spacer: <b>{deltaStackToBars}</b> mm
        </div>

        <div style={styles.hr} />

        <div>
          Δ Sedlo → riadidlá (horizontal): <b>{deltaSaddleToBarHorizontal}</b>{" "}
          mm
        </div>
        <div>
          Δ Sedlo → riadidlá (drop): <b>{deltaSaddleToBarDrop}</b> mm
        </div>
        <div>
          Δ Sedlo → riadidlá (diag): <b>{deltaSaddleToBarDiagonal}</b> mm
        </div>

        <div style={styles.hint}>
          Pozitívne Δ horizontal = bicykel A viac natiahne jazdca od sedla k
          riadidlám. Pozitívne Δ drop = väčší výškový rozdiel sedlo → riadidlá
          na A. Pozitívne Δ diag = celkovo dlhšia vzdialenosť k riadidlám na A.
        </div>
      </div>
    </div>
  );
}

const styles = {
  app: {
    padding: 20,
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif",
    color: "#111",
  },
  h2: { margin: "0 0 14px 0" },
  grid2: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 16,
    alignItems: "start",
    marginBottom: 16,
  },
  card: {
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: 12,
    padding: 12,
    boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
  },
  cardTitle: { fontWeight: 800, marginBottom: 10 },
  sectionTitle: {
    fontWeight: 700,
    marginTop: 6,
    marginBottom: 6,
    fontSize: 13,
    color: "#111",
  },
  label: { display: "block", marginBottom: 10 },
  labelText: { fontSize: 12, color: "#374151", marginBottom: 4 },
  select: {
    width: "100%",
    padding: "8px 10px",
    borderRadius: 10,
    border: "1px solid #d1d5db",
    background: "#fff",
  },
  input: {
    width: "100%",
    padding: "8px 10px",
    borderRadius: 10,
    border: "1px solid #d1d5db",
  },
  row2: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 10,
    marginTop: 8,
    marginBottom: 8,
  },
  row3: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr 1fr",
    gap: 10,
    marginTop: 8,
    marginBottom: 8,
  },
  meta: { marginTop: 8, fontSize: 13, color: "#111", lineHeight: 1.6 },
  poseWrap: {
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: 12,
    padding: 12,
  },
  svg: {
    background: "#fafafa",
    border: "1px solid #e5e7eb",
    borderRadius: 12,
    display: "block",
  },
  poseInfo: { marginTop: 8, fontSize: 14 },
  poseTitle: { fontWeight: 800, marginBottom: 2 },
  poseSub: { fontSize: 12, color: "#4b5563", marginTop: 2 },
  delta: {
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: 12,
    padding: 12,
  },
  hint: { fontSize: 12, color: "#6b7280", marginTop: 6, lineHeight: 1.5 },
  hr: { height: 1, background: "#e5e7eb", margin: "10px 0" },
};
