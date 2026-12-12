// Campus photo + free OpenStreetMap embed (no API key, no user data sent).
import { MapPin } from 'lucide-react';

const LAT = 34.1986, LON = 73.2420; // COMSATS University, Abbottabad campus (approx.)
const d = 0.006;
const MAP = `https://www.openstreetmap.org/export/embed.html?bbox=${LON - d}%2C${LAT - d}%2C${LON + d}%2C${LAT + d}&layer=mapnik&marker=${LAT}%2C${LON}`;

export default function CampusCard({ photo = '/campus-3.webp' }) {
  return (
    <section className="card campus-card" aria-labelledby="campus-h">
      <div className="campus-photo" style={{ backgroundImage: `url('${photo}')` }} role="img" aria-label="Campus photo" />
      <div className="campus-info">
        <h2 id="campus-h"><MapPin size={18} aria-hidden /> Campus</h2>
        <p className="muted small">Exams are held in the lecture halls (LH-1 to LH-4) on the main campus. Check your date sheet for your room.</p>
        <iframe title="Campus map" src={MAP} loading="lazy" className="campus-map" referrerPolicy="no-referrer" />
        <a className="small" href={`https://www.openstreetmap.org/?mlat=${LAT}&mlon=${LON}#map=16/${LAT}/${LON}`} target="_blank" rel="noreferrer">Open larger map</a>
      </div>
    </section>
  );
}
