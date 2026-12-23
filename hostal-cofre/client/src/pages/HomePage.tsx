import Hero from '../components/home/Hero'
import AboutSection from '../components/home/AboutSection'
import PresentationMediaSection, {
  type PresentationMedia,
} from '../components/home/PresentationMediaSection'

// Optional real photo/video after the menu introduction. See docs/HOME-MEDIA.md.
const presentationMedia: PresentationMedia | null = null

export default function HomePage() {
  return (
    <>
      <Hero />
      <AboutSection />
      <PresentationMediaSection media={presentationMedia} />
    </>
  )
}
