export function Trouble({ again }: { again: () => void }) {
  return (
    <div className="trouble wide" role="alert">
      <h2>The numbers didn't arrive</h2>
      <p>The site may just be waking up. Give it a few seconds.</p>
      <button className="main" onClick={again}>Try again</button>
    </div>
  );
}
