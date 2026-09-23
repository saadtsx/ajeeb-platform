import { redirect } from "next/navigation";

/** Drivers are registered by merchants only — no self-registration. */
export default async function DriverRegisterPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  redirect(`/${locale}/auth/login`);
}
