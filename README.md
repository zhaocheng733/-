<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<title>开放世界赛车游戏</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{overflow:hidden;background:#222}
canvas{display:block;margin:0 auto;background:#558855}
.info{position:absolute;top:10px;left:10px;color:#fff;font-family:sans-serif;
background:rgba(0,0,0,0.6);padding:8px;border-radius:6px}
</style>
</head>
<body>
<div class="info">
  <div>W：加速｜S：减速/倒车</div>
  <div>A D：左右转向</div>
  <div id="speed">速度：0</div>
</div>
<canvas id="game"></canvas>
<script>
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
function resize(){
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
resize();
window.addEventListener('resize',resize);

const car = {
  x: canvas.width/2,
  y: canvas.height/2,
  angle:0,
  speed:0,
  maxSpeed:6,
  acc:0.12,
  dec:0.06,
  turnSpeed:0.035
}
const keys = {};
window.addEventListener('keydown',e=>keys[e.key.toLowerCase()]=true);
window.addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);

function drawWorld(){
  ctx.fillStyle="#589958";
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle="#777777";
  ctx.fillRect(0,canvas.height/2-35,canvas.width,70);
  ctx.fillRect(canvas.width/2-35,0,70,canvas.height);
}
function drawCar(){
  ctx.save();
  ctx.translate(car.x,car.y);
  ctx.rotate(car.angle);
  ctx.fillStyle="#2266dd";
  ctx.fillRect(-22,-12,44,24);
  ctx.fillStyle="#111";
  ctx.fillRect(-18,-14,12,6);
  ctx.fillRect(-18,8,12,6);
  ctx.fillRect(6,-14,12,6);
  ctx.fillRect(6,8,12,6);
  ctx.restore();
}
function update(){
  if(keys['w']) car.speed += car.acc;
  if(keys['s']) car.speed -= car.acc;
  if(keys['a']) car.angle -= car.turnSpeed;
  if(keys['d']) car.angle += car.turnSpeed;

  car.speed = Math.max(-3, Math.min(car.maxSpeed, car.speed));
  if(!keys['w'] && !keys['s']){
    if(car.speed>0) car.speed -= car.dec;
    if(car.speed<0) car.speed += car.dec;
  }
  car.x += Math.cos(car.angle)*car.speed;
  car.y += Math.sin(car.angle)*car.speed;
  if(car.x<25) car.x=25;
  if(car.x>canvas.width-25) car.x=canvas.width-25;
  if(car.y<25) car.y=25;
  if(car.y>canvas.height-25) car.y=canvas.height-25;

  document.getElementById('speed').innerText = "速度："+car.speed.toFixed(2);
}
function loop(){
  drawWorld();
  update();
  drawCar();
  requestAnimationFrame(loop);
}
loop();
</script>
</body>
</html>
