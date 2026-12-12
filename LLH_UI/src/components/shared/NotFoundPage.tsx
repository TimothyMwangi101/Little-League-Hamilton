import { Link } from 'react-router'

export default function NotFoundPage() {
  return (
    <main
      className="mx-auto flex w-full max-w-[1600px] flex-1 items-center justify-center p-4 sm:p-8"
      id="main-content"
    >
      <section
        aria-labelledby="not-found-heading"
        className="w-full max-w-2xl border-2 border-text-main bg-white p-8 text-center shadow-hard"
      >
        <p className="mb-2 text-sm font-bold uppercase tracking-widest text-accent">
          Error 404
        </p>
        <h1 className="font-heading text-4xl font-bold" id="not-found-heading">
          Page not found
        </h1>
        <p className="mt-4 text-muted">
          The page you requested does not exist or may have moved.
        </p>
        <Link
          className="mt-6 inline-flex border-2 border-text-main bg-primary px-6 py-3 font-bold uppercase tracking-wide text-white shadow-hard-hover hover:shadow-hard"
          to="/"
        >
          Return to dashboard
        </Link>
      </section>
    </main>
  )
}
