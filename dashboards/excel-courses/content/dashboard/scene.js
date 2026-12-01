import {
  AmbientLight, BoxGeometry, BufferGeometry, Color, DirectionalLight, ExtrudeGeometry,
  Group, HemisphereLight, LineBasicMaterial, LineSegments, Mesh, MeshStandardMaterial,
  OrthographicCamera, Raycaster, Scene, Shape, SRGBColorSpace, Vector2, Vector3, WebGLRenderer,
} from "../assets/three.module.min.js";

const colours = {
  before: { body: "#38bf93", top: "#87edd0", front: "#42b98d", side: "#238367" },
  may: { body: "#f1bb61", top: "#ffe198", front: "#e7b35c", side: "#a77938" },
  after: { body: "#44c9cb", top: "#9ff6ec", front: "#56c4c0", side: "#2d9294" },
};

function columnGeometry(height) {
  const outline = new Shape();
  const x = .307, z = .29, radius = .065;
  outline.moveTo(-x + radius, -z);
  outline.lineTo(x - radius, -z); outline.quadraticCurveTo(x, -z, x, -z + radius);
  outline.lineTo(x, z - radius); outline.quadraticCurveTo(x, z, x - radius, z);
  outline.lineTo(-x + radius, z); outline.quadraticCurveTo(-x, z, -x, z - radius);
  outline.lineTo(-x, -z + radius); outline.quadraticCurveTo(-x, -z, -x + radius, -z);
  const geometry = new ExtrudeGeometry(outline, { depth: height, bevelEnabled: true, bevelSegments: 1, steps: 1, bevelSize: .014, bevelThickness: .012, curveSegments: 3 });
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

export function createMonthlyScene(host, months, onSelect, onHover, labels) {
  const scene = new Scene();
  const world = new Group();
  scene.add(world);
  const camera = new OrthographicCamera(-7, 7, 3, -3, .1, 100);
  const raycaster = new Raycaster();
  const pointer = new Vector2();
  const max = Math.max(1, ...months.map(month => month.registrations));
  const units = 3.12 / max;
  const centre = (months.length - 1) / 2;
  const direction = new DirectionalLight(0xfffbdf, 2.1);
  direction.position.set(-3, 9, 8);
  scene.add(direction, new HemisphereLight(0xd8fff7, 0x234438, 1.65), new AmbientLight(0xccf1e9, .35));
  const walls = [];
  const outlines = [];
  function segment(points, ax, ay, az, bx, by, bz) {
    points.push(new Vector3(ax, ay, az), new Vector3(bx, by, bz));
  }
  function lineSet(points, color, opacity) {
    const geometry = new BufferGeometry().setFromPoints(points);
    const lines = new LineSegments(geometry, new LineBasicMaterial({color, transparent:true, opacity}));
    world.add(lines);
  }
  const floorLines = [];
  const extent = centre + 1.1;
  for (let x = -centre - 1; x <= centre + 1; x += .5) segment(floorLines, x, -.025, -1.38, x, -.025, 1);
  for (let z = -1.35; z <= 1.05; z += .34) segment(floorLines, -extent, -.025, z, extent, -.025, z);
  lineSet(floorLines, 0x5b9388, .36);
  const plinthMaterial = new MeshStandardMaterial({color:0x1b4942, roughness:.68});
  const plinthGeometry = new BoxGeometry(.88, .085, .92);
  months.forEach((month, i) => {
    const x = i - centre;
    const height = Math.max(month.registrations * units, .012);
    const palette = colours[month.period];
    const base = new Mesh(plinthGeometry, plinthMaterial);
    base.position.set(x, .006, 0);
    world.add(base);
    const material = new MeshStandardMaterial({color:palette.body, metalness:.12, roughness:.42});
    const wall = new Mesh(columnGeometry(height), material);
    wall.position.set(x, .056, 0); wall.userData.monthIndex = i;
    world.add(wall); walls.push(wall);
    const cuts = [];
    for (let seat = 5; seat < month.registrations; seat += 5) {
      const y = .056 + units * seat;
      segment(cuts, x - .288, y, .306, x + .288, y, .306);
      segment(cuts, x + .323, y, -.25, x + .323, y, .25);
      segment(cuts, x - .323, y, -.25, x - .323, y, .25);
    }
    const cap = .075 + height;
    segment(cuts, x, cap, -.24, x, cap, .24);
    segment(cuts, x - .25, cap, 0, x + .25, cap, 0);
    outlines.push(...cuts);
  });
  lineSet(outlines, 0x1a594f, .51);

  let canvas = document.createElement("canvas");
  let renderer;
  let painter;
  try {
    const context = canvas.getContext("webgl2", {alpha:true, antialias:true}) || canvas.getContext("webgl", {alpha:true, antialias:true});
    if (!context) throw new Error("WebGL unavailable");
    renderer = new WebGLRenderer({canvas, context, alpha:true, antialias:true});
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.setClearColor(0x092d28, 0);
  } catch {
    canvas = document.createElement("canvas");
    painter = canvas.getContext("2d");
  }
  canvas.setAttribute("aria-hidden", "true");
  host.prepend(canvas);
  host.dataset.engine = renderer ? "three-webgl" : "three-projected";
  let yaw = .24, pitch = .41, barScale = 1;
  let active = -1, hover = -1, drag = null, frame = 0, width = 1, height = 1, scale = 1;
  const projection = new Vector3();
  function point(x, y, z) {
    projection.set(x, y * barScale, z).project(camera);
    return [(projection.x * .5 + .5) * width, (-projection.y * .5 + .5) * height];
  }
  function drawLines(vertices, colour, weight) {
    painter.strokeStyle = colour; painter.lineWidth = weight; painter.beginPath();
    for (let i = 0; i < vertices.length; i += 2) {
      const a = vertices[i], b = vertices[i + 1];
      painter.moveTo(...point(a.x,a.y,a.z)); painter.lineTo(...point(b.x,b.y,b.z));
    }
    painter.stroke();
  }
  function face(points, fill) {
    painter.beginPath();
    points.forEach((p, i) => { const [x,y] = point(...p); if (i) painter.lineTo(x,y); else painter.moveTo(x,y); });
    painter.closePath(); painter.fillStyle = fill; painter.fill();
  }
  function prism(x, top, halfWidth, halfDepth, bottom, colors) {
    const a = x - halfWidth, b = x + halfWidth, z = halfDepth, sideX = yaw >= 0 ? b : a;
    face([[a,bottom,z],[b,bottom,z],[b,top,z],[a,top,z]],colors.front);
    face([[sideX,bottom,-z],[sideX,bottom,z],[sideX,top,z],[sideX,top,-z]],colors.side);
    face([[a,top,-z],[b,top,-z],[b,top,z],[a,top,z]],colors.top);
  }
  function paint() {
    if (!painter) return;
    painter.setTransform(scale,0,0,scale,0,0); painter.clearRect(0,0,width,height);
    drawLines(floorLines, "rgba(126,204,182,.26)", .65);
    const indices = months.map((_,i)=>i);
    if (yaw < 0) indices.reverse();
    for (const i of indices) {
      const x = i-centre, top = .07 + months[i].registrations*units;
      const colors = colours[months[i].period];
      prism(x, .05, .44, .46, -.036, {front:"#205046",side:"#183c38",top:"#285b4f"});
      prism(x, top, .316, .299, .052, {...colors, top:i===active||i===hover?"#e4fff2":colors.top});
      const cuts = [];
      for(let s=5;s<months[i].registrations;s+=5) {
        const y=.06+s*units, edge=x+(yaw>=0?.317:-.317);
        segment(cuts,x-.316,y,.3,x+.316,y,.3); segment(cuts,edge,y,-.3,edge,y,.3);
      }
      segment(cuts,x,top,-.25,x,top,.25); segment(cuts,x-.26,top,0,x+.26,top,0);
      drawLines(cuts, "rgba(19,81,67,.48)", .72);
    }
  }
  function draw() {
    frame=0;
    const aspect=width/height;
    const viewHeight=Math.max(4.55, (months.length+1.05)/aspect);
    camera.left=-viewHeight*aspect/2; camera.right=-camera.left;
    camera.top=viewHeight/2; camera.bottom=-camera.top;
    barScale=Math.max(1,viewHeight/4.55*.93); world.scale.y=barScale;
    const targetY=1.36*barScale;
    camera.position.set(18*Math.sin(yaw)*Math.cos(pitch), targetY+18*Math.sin(pitch), 18*Math.cos(yaw)*Math.cos(pitch));
    camera.lookAt(0,targetY,0); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
    if(renderer) renderer.render(scene,camera); else paint();
    months.forEach((month,i)=>{
      const [lx,ly]=point(i-centre,0,.63);
      const [vx,vy]=point(i-centre,.1+month.registrations*units,0);
      const label=labels(i,"month"), value=labels(i,"value");
      if(label){label.style.left=lx+"px";label.style.top=(ly+3)+"px";}
      if(value){value.style.left=vx+"px";value.style.top=(vy-8)+"px";}
    });
  }
  function redraw() { if(!frame) frame=requestAnimationFrame(draw); }
  function resize() {
    width=Math.max(1,host.clientWidth);height=Math.max(1,host.clientHeight);
    scale=Math.min(window.devicePixelRatio||1,2);
    if(renderer){renderer.setPixelRatio(scale);renderer.setSize(width,height,false);}
    else {canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);}
    draw();
  }
  function highlight(selected, hovered) {
    active=selected;hover=hovered;
    walls.forEach((wall,i)=>{wall.material.emissive.set(new Color(i===active?0x21744f:i===hover?0x2e5446:0x000000));});
    redraw();
  }
  function hit(ev) {
    const bounds=canvas.getBoundingClientRect();
    pointer.set((ev.clientX-bounds.left)/bounds.width*2-1,-(ev.clientY-bounds.top)/bounds.height*2+1);
    world.updateMatrixWorld(true); raycaster.setFromCamera(pointer,camera);
    return raycaster.intersectObjects(walls,false)[0]?.object.userData.monthIndex ?? -1;
  }
  function down(ev) {
    if(ev.button!==0) return;
    drag={x:ev.clientX,y:ev.clientY,yaw,pitch,moved:false};
    canvas.setPointerCapture(ev.pointerId);
  }
  function move(ev) {
    if(drag) {
      const dx=ev.clientX-drag.x,dy=ev.clientY-drag.y;
      if(Math.abs(dx)+Math.abs(dy)>5) drag.moved=true;
      if(drag.moved){yaw=Math.max(-.48,Math.min(.48,drag.yaw+dx*.004));pitch=Math.max(.24,Math.min(.66,drag.pitch+dy*.003));redraw();}
    } else {
      const index=hit(ev);
      canvas.style.cursor=index>=0?"pointer":"grab";
      onHover(index);
    }
  }
  function up(ev) {
    if(drag&&!drag.moved){const idx=hit(ev);if(idx>=0)onSelect(idx);}
    drag=null;
  }
  const cancel=()=>{drag=null;onHover(-1);};
  const leave=()=>{if(!drag)onHover(-1);};
  function lost(ev) {
    ev.preventDefault();
    if(!renderer) return;
    const replacement=document.createElement("canvas");
    replacement.setAttribute("aria-hidden","true");
    canvas.replaceWith(replacement);canvas=replacement;
    renderer.dispose();renderer=null;painter=canvas.getContext("2d");host.dataset.engine="three-projected";
    bind();resize();
  }
  function bind() {
    canvas.addEventListener("pointerdown",down);canvas.addEventListener("pointermove",move);
    canvas.addEventListener("pointerup",up);canvas.addEventListener("pointercancel",cancel);
    canvas.addEventListener("pointerleave",leave);canvas.addEventListener("webglcontextlost",lost);
  }
  bind();
  const observer=new ResizeObserver(resize);observer.observe(host);resize();
  return {
    highlight,
    reset(){yaw=.24;pitch=.41;redraw();},
    turn(step){yaw=Math.max(-.48,Math.min(.48,yaw+step));redraw();},
    destroy(){
      observer.disconnect();if(frame)cancelAnimationFrame(frame);
      canvas.removeEventListener("webglcontextlost",lost);canvas.remove();renderer?.dispose();
      const geometries=new Set(),materials=new Set();
      scene.traverse(obj=>{if(obj.geometry)geometries.add(obj.geometry);if(obj.material)materials.add(obj.material);});
      geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
    }
  };
}
