import Image from "next/image";
import { HOME_ASSETS } from "@/lib/home-assets";

export function HomeEnergyWave({ locale }: { locale: string }) {
  const ar = locale === "ar";

  return (
    <section
      className="relative w-full overflow-hidden rounded-2xl"
      aria-hidden="true"
    >
      <div className="relative aspect-[3/1] min-h-[100px] w-full sm:min-h-[120px] md:min-h-[140px]">
        <Image
          src={HOME_ASSETS.energyWave}
          alt=""
          fill
          loading="lazy"
          sizes="100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-ajeeb/20 via-transparent to-ajeeb/20" />
      </div>
      <p
        className="absolute inset-x-0 bottom-2 text-center text-[10px] font-extrabold uppercase tracking-[0.2em] text-white/90 drop-shadow sm:text-xs"
        aria-label={ar ? "من حيّك إلى بابك" : "From your hood to your door"}
      >
        {ar ? "من حيّك → إلى بابك" : "Your hood → your door"}
      </p>
    </section>
  );
}
