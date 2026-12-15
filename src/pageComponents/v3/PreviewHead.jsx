import Head from "next/head";

// Prototype routes must never be indexed or compete with the live pages.
export default function PreviewHead({ title }) {
  return (
    <Head>
      <title>{`${title} · V3 preview · Aquakart`}</title>
      <meta name="robots" content="noindex, nofollow" />
    </Head>
  );
}
