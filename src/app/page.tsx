import HomeExperience from '@/components/home/HomeExperience';
import SceneArtists from '@/components/home/SceneArtists';
import SceneGenres from '@/components/home/SceneGenres';
import SceneOutro from '@/components/home/SceneOutro';
import SceneWhy from '@/components/home/SceneWhy';

export default function Home() {
  return (
    <HomeExperience
      after={
        <>
          <SceneGenres />
          <SceneArtists />
          <SceneWhy />
          <SceneOutro />
        </>
      }
    />
  );
}
