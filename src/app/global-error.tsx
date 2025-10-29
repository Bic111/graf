'use client';

export default function GlobalError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <html>
      <body>
        <h2>Coś poszło nie tak!</h2>
        <p>{error.message}</p>
        <button onClick={() => reset()}>Spróbuj ponownie</button>
      </body>
    </html>
  );
}
