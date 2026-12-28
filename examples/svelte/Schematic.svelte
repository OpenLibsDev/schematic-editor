<script>
  import SchematicEditor from "@openlibsdev/schematic-editor";

  // a project with one page: a DC source and a resistor
  const project = SchematicEditor.createProject();
  const diagram = project.pages[0].diagram;
  SchematicEditor.addComponent(project, diagram, "elDcSource", 40, 60);
  SchematicEditor.addComponent(project, diagram, "elResistor", 200, 40);
</script>

<div>{@html SchematicEditor.toSVG(diagram)}</div>
<pre>{SchematicEditor.spiceNetlist(project)}</pre>
