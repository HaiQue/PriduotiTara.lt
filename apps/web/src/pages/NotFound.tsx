import { Link } from 'react-router';

export function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-5 text-center">
      <h1 className="text-4xl font-bold">Puslapis nerastas</h1>
      <Link to="/">Grįžti į pradžią</Link>
    </div>
  );
}
