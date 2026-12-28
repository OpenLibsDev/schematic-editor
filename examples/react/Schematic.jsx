import { useMemo } from "react";
import SchematicEditor from "@openlibsdev/schematic-editor";

export default function Schematic() {
  // a project with one page: a DC source and a resistor
  const project = useMemo(() => {
    const p = SchematicEditor.createProject();
    const d = p.pages[0].diagram;
    SchematicEditor.addComponent(p, d, "elDcSource", 40, 60);
    SchematicEditor.addComponent(p, d, "elResistor", 200, 40);
    return p;
  }, []);

  return (
    <>
      <div dangerouslySetInnerHTML={{ __html: SchematicEditor.toSVG(project.pages[0].diagram) }} />
      <pre>{SchematicEditor.spiceNetlist(project)}</pre>
    </>
  );
}
