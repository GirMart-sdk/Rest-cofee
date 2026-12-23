export type PresentationMedia =
  | { type: 'image'; src: string; alt: string; caption?: string }
  | {
      type: 'video'
      src: string
      label: string
      poster?: string
      captionsSrc?: string
      caption?: string
    }

export default function PresentationMediaSection({ media }: { media: PresentationMedia | null }) {
  if (!media) return null

  return (
    <section className="section-padding bg-gray-50" aria-label="Presentación del establecimiento">
      <figure className="container-main max-w-5xl">
        <div className="overflow-hidden rounded-2xl bg-black shadow-lg">
          {media.type === 'image' ? (
            <img
              src={media.src}
              alt={media.alt}
              loading="lazy"
              decoding="async"
              className="w-full max-h-[640px] object-contain"
            />
          ) : (
            <video
              key={media.src}
              src={media.src}
              poster={media.poster}
              aria-label={media.label}
              controls
              playsInline
              preload="none"
              className="w-full max-h-[640px]"
            >
              {media.captionsSrc && (
                <track
                  kind="captions"
                  src={media.captionsSrc}
                  srcLang="es"
                  label="Español"
                  default
                />
              )}
              Tu navegador no admite este video. <a href={media.src}>Abrir video</a>.
            </video>
          )}
        </div>
        {media.caption && (
          <figcaption className="mt-4 text-center text-sm leading-6 text-gray-600">
            {media.caption}
          </figcaption>
        )}
      </figure>
    </section>
  )
}
