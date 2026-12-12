// Bold moment #1: seats as filled/empty segments (bar for large courses). See DESIGN.md.
export default function SeatMeter({ total, enrolled, waitlistPosition, compact }) {
  const left = Math.max(0, total - enrolled);
  const tone = left === 0 ? 'danger' : (left <= 1 || left <= Math.ceil(total * 0.1)) ? 'warning' : 'primary';
  const label = left === 0 ? 'Full' : `${left} of ${total} seat${total === 1 ? '' : 's'} left`;
  const segmented = total <= 12;
  return (
    <div className={`seatmeter seatmeter-${tone}${compact ? ' seatmeter-compact' : ''}`}
      role="meter" aria-valuemin={0} aria-valuemax={total} aria-valuenow={enrolled} aria-label={`Seats: ${label}`}>
      {segmented ? (
        <div className="seat-segs" aria-hidden>
          {Array.from({ length: total }, (_, i) => <span key={i} className={i < enrolled ? 'seat on' : 'seat'} />)}
        </div>
      ) : (
        <div className="seat-bar" aria-hidden><span style={{ width: `${Math.min(100, (enrolled / total) * 100)}%` }} /></div>
      )}
      <div className="seat-text num">
        <strong>{label}</strong>
        {waitlistPosition ? <span> · waitlist #{waitlistPosition}</span> : null}
      </div>
    </div>
  );
}
