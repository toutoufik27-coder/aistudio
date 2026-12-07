import { Composition } from "remotion";
import { Kartun3D } from "./videos/kartun3d/Kartun3D";
import { CaptionsGreen } from "./videos/kartun3d/CaptionsGreen";
import { FPS, TOTAL } from "./videos/kartun3d/story";

export const MyComposition = () => {
  return (
    <>
      <Composition
        id="Kartun3D"
        component={Kartun3D}
        durationInFrames={TOTAL}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="Kartun3DCaptions"
        component={CaptionsGreen}
        durationInFrames={TOTAL}
        fps={FPS}
        width={1080}
        height={1920}
      />
    </>
  );
};
