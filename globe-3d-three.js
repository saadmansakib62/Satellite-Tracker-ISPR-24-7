/* ==========================================================================
 * js/globe-3d-three.js — 3D Three.js Earth Globe & GPU Point Cloud
 * Extracted from ISPR Satellite Monitoring Command
 * ========================================================================== */

function fillLatLonAltVec3(lat, lon, r, out) {
      const phi = (90 - lat) * DEG2RAD;
      const theta = (lon + 180) * DEG2RAD;
      const sinPhi = Math.sin(phi);
      out.set(
        -r * sinPhi * Math.cos(theta),
        r * Math.cos(phi),
        r * sinPhi * Math.sin(theta)
      );
      return out;
    }

function latLonAltToVec3(lat, lon, r) {
      return fillLatLonAltVec3(lat, lon, r, new THREE.Vector3());
    }

function satAltTo3DRadius(sat) {
      const alt = sat.altKm || 550;
      if (alt > 30000) return GLOBE_R + 3.4;
      if (alt > 10000) return GLOBE_R + 2.2;
      return GLOBE_R + 0.42 + (alt / 2200);
    }

function buildProceduralEarthCanvas() {
      const c = document.createElement('canvas');
      c.width = 2048;
      c.height = 1024;
      const ctx = c.getContext('2d');
      const grad = ctx.createLinearGradient(0, 0, 0, 1024);
      grad.addColorStop(0, '#092344');
      grad.addColorStop(0.5, '#071b36');
      grad.addColorStop(1, '#08203e');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 2048, 1024);

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= 2048; x += 128) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 1024); ctx.stroke(); }
      for (let y = 0; y <= 1024; y += 128) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(2048, y); ctx.stroke(); }

      const landPolys = [
        [[28, 70], [60, 72], [115, 74], [148, 62], [140, 42], [122, 32], [108, 16], [100, 12], [92, 21], [87, 22], [79, 8], [72, 21], [62, 25], [48, 30], [36, 36], [12, 38], [-9, 38], [2, 50], [18, 60]],
        [[-16, 16], [10, 36], [33, 31], [43, 12], [50, 11], [40, -10], [28, -33], [16, -34], [12, -12], [8, 4], [-10, 5]],
        [[114, -22], [130, -12], [144, -14], [153, -28], [148, -38], [132, -32], [115, -34]],
        [[-165, 66], [-130, 70], [-95, 68], [-62, 52], [-75, 34], [-82, 25], [-98, 20], [-105, 22], [-118, 34], [-128, 52]],
        [[-78, 9], [-60, 10], [-35, -6], [-40, -22], [-58, -38], [-68, -54], [-74, -44], [-72, -18], [-80, -4]]
      ];
      ctx.fillStyle = '#14332a';
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.35)';
      ctx.lineWidth = 1.6;
      landPolys.forEach(poly => {
        ctx.beginPath();
        poly.forEach((pt, idx) => {
          const px = ((pt[0] + 180) / 360) * 2048;
          const py = ((90 - pt[1]) / 180) * 1024;
          if (idx === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });

      const ring = BD_GEOJSON.geometry.coordinates[0];
      ctx.beginPath();
      ring.forEach((pt, idx) => {
        const px = ((pt[0] + 180) / 360) * 2048;
        const py = ((90 - pt[1]) / 180) * 1024;
        if (idx === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fillStyle = 'rgba(16, 185, 129, 0.72)';
      ctx.fill();
      ctx.strokeStyle = '#6ee7b7';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      return c;
    }

function enhanceGlobeWithLiveEsriTiles(canvas, texture) {
      const ctx = canvas.getContext('2d');
      const z = 3;
      const n = 8;
      const tileW = canvas.width / n;
      for (let tx = 0; tx < n; tx++) {
        for (let ty = 0; ty < n; ty++) {
          const latTop = Math.atan(Math.sinh(Math.PI * (1 - (2 * ty) / n))) * RAD2DEG;
          const latBot = Math.atan(Math.sinh(Math.PI * (1 - (2 * (ty + 1)) / n))) * RAD2DEG;
          const pyTop = ((90 - latTop) / 180) * canvas.height;
          const pyBot = ((90 - latBot) / 180) * canvas.height;
          const dx = tx * tileW;
          const dy = pyTop;
          const dh = Math.max(1, pyBot - pyTop);
          const url = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${ty}/${tx}`;
          fetchCorsTileImage(url).then(img => {
            if (!img) return;
            ctx.save();
            ctx.globalAlpha = 0.92;
            ctx.drawImage(img, dx, dy, tileW, dh);
            ctx.restore();
            texture.needsUpdate = true;
          });
        }
      }
    }

function rebuild3DGeofenceRing() {
      if (!globe3D.geofenceGroup) return;
      while (globe3D.geofenceGroup.children.length) {
        globe3D.geofenceGroup.remove(globe3D.geofenceGroup.children[0]);
      }
      const bdPts = BD_GEOJSON.geometry.coordinates[0].map(p => latLonAltToVec3(p[1], p[0], GLOBE_R + 0.035));
      const bdGeo = new THREE.BufferGeometry().setFromPoints(bdPts);
      globe3D.geofenceGroup.add(new THREE.Line(bdGeo, new THREE.LineBasicMaterial({ color: 0x34d399 })));

      if (bdBufferFeature && bdBufferFeature.geometry && bdBufferFeature.geometry.coordinates) {
        const coords = bdBufferFeature.geometry.type === 'MultiPolygon'
          ? bdBufferFeature.geometry.coordinates[0][0]
          : bdBufferFeature.geometry.coordinates[0];
        const bufPts = coords.map(p => latLonAltToVec3(p[1], p[0], GLOBE_R + 0.045));
        const bufGeo = new THREE.BufferGeometry().setFromPoints(bufPts);
        globe3D.geofenceGroup.add(new THREE.Line(bufGeo, new THREE.LineBasicMaterial({ color: 0xfacc15 })));
      }

      if (state.settings.showSites) {
        const pinGeo = new THREE.SphereGeometry(0.045, 8, 8);
        const borderMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
        const infraMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
        BD_BORDER_SITES.forEach(s => {
          const m = new THREE.Mesh(pinGeo, borderMat);
          m.position.copy(latLonAltToVec3(s.lat, s.lon, GLOBE_R + 0.04));
          globe3D.geofenceGroup.add(m);
        });
        BD_INFRA_SITES.forEach(s => {
          const m = new THREE.Mesh(pinGeo, infraMat);
          m.position.copy(latLonAltToVec3(s.lat, s.lon, GLOBE_R + 0.04));
          globe3D.geofenceGroup.add(m);
        });
      }
    }

function init3DGlobe() {
      if (globe3D.ready || !window.THREE) return;
      const canvas = document.getElementById('globe-3d-canvas');
      const wrap = document.getElementById('globe-3d-wrap');
      if (!canvas || !wrap) return;

      const w = wrap.clientWidth || window.innerWidth;
      const h = wrap.clientHeight || window.innerHeight;

      try {
        globe3D.scene = new THREE.Scene();
        globe3D.camera = new THREE.PerspectiveCamera(42, w / Math.max(1, h), 0.1, 300);
        globe3D.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
        globe3D.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        globe3D.renderer.setSize(w, h, false);
      } catch (err) {
        console.warn('WebGL unavailable, falling back to 2D Satellite Hybrid view:', err);
        globe3D.ready = false;
        return;
      }

      globe3D.raycaster = new THREE.Raycaster();
      globe3D.raycaster.params.Points = { threshold: 0.24 };
      globe3D.pointer = new THREE.Vector2();

      globe3D.scene.add(new THREE.AmbientLight(0xdbeafe, 1.05));
      const dirLight = new THREE.DirectionalLight(0xffffff, 0.75);
      dirLight.position.set(22, 16, 20);
      globe3D.scene.add(dirLight);

      const starVerts = [];
      for (let i = 0; i < 900; i++) {
        const r = 70 + Math.random() * 60;
        const u = Math.random(), v = Math.random();
        const th = u * 2 * Math.PI, ph = Math.acos(2 * v - 1);
        starVerts.push(r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th));
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starVerts, 3));
      globe3D.scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0x94a3b8, size: 0.35 })));

      const texCanvas = buildProceduralEarthCanvas();
      const earthTex = new THREE.CanvasTexture(texCanvas);
      globe3D.earthMesh = new THREE.Mesh(
        new THREE.SphereGeometry(GLOBE_R, 64, 48),
        new THREE.MeshPhongMaterial({ map: earthTex, shininess: 10 })
      );
      globe3D.scene.add(globe3D.earthMesh);
      enhanceGlobeWithLiveEsriTiles(texCanvas, earthTex);

      globe3D.scene.add(new THREE.Mesh(
        new THREE.SphereGeometry(GLOBE_R + 0.16, 48, 36),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.1, side: THREE.BackSide })
      ));

      globe3D.cloudMesh = new THREE.Mesh(
        new THREE.SphereGeometry(GLOBE_R + 0.08, 40, 32),
        new THREE.MeshBasicMaterial({ color: 0xe0f2fe, wireframe: true, transparent: true, opacity: 0.045 })
      );
      globe3D.cloudMesh.visible = !!state.settings.showClouds3D;
      globe3D.scene.add(globe3D.cloudMesh);

      globe3D.geofenceGroup = new THREE.Group();
      globe3D.satGroup = new THREE.Group();
      globe3D.beamGroup = new THREE.Group();
      globe3D.globalPlotGroup = new THREE.Group();
      globe3D.routeGroup = new THREE.Group();
      globe3D.scene.add(globe3D.geofenceGroup, globe3D.satGroup, globe3D.beamGroup, globe3D.globalPlotGroup, globe3D.routeGroup);

      const maxPts = 22000;
      globePointsPositions = new Float32Array(maxPts * 3);
      globePointsColors = new Float32Array(maxPts * 3);
      const ptsGeo = new THREE.BufferGeometry();
      ptsGeo.setAttribute('position', new THREE.BufferAttribute(globePointsPositions, 3));
      ptsGeo.setAttribute('color', new THREE.BufferAttribute(globePointsColors, 3));
      ptsGeo.setDrawRange(0, 0);
      globePoints3D = new THREE.Points(ptsGeo, new THREE.PointsMaterial({ size: 0.16, vertexColors: true, sizeAttenuation: true }));
      globePoints3D.frustumCulled = false;
      globe3D.scene.add(globePoints3D);

      rebuild3DGeofenceRing();

      canvas.addEventListener('pointerdown', e => {
        globe3D.isDragging = true;
        globe3D.lastX = e.clientX;
        globe3D.lastY = e.clientY;
        globe3D.movedPx = 0;
      });
      window.addEventListener('pointermove', e => {
        if (!globe3D.isDragging) return;
        const dx = e.clientX - globe3D.lastX;
        const dy = e.clientY - globe3D.lastY;
        globe3D.lastX = e.clientX;
        globe3D.lastY = e.clientY;
        globe3D.movedPx += Math.abs(dx) + Math.abs(dy);
        const speed = 0.24 * (globe3D.dist / 16);
        globe3D.targetLon -= dx * speed;
        globe3D.targetLat = Math.max(-80, Math.min(80, globe3D.targetLat + dy * speed));
      });
      window.addEventListener('pointerup', e => {
        if (!globe3D.isDragging) return;
        globe3D.isDragging = false;
        if (globe3D.movedPx < 6) handle3DGlobeClick(e);
        syncLeafletFrom3DCamera();
      });
      canvas.addEventListener('wheel', e => {
        e.preventDefault();
        globe3D.targetDist = Math.max(GLOBE_R + 1.8, Math.min(44, globe3D.targetDist + e.deltaY * 0.01));
        syncLeafletFrom3DCamera();
      }, { passive: false });

      globe3D.ready = true;
      if (state.lastMapView) {
        globe3D.lat = state.lastMapView.lat;
        globe3D.lon = state.lastMapView.lon;
        globe3D.targetLat = state.lastMapView.lat;
        globe3D.targetLon = state.lastMapView.lon;
      }
    }

function handle3DGlobeClick(e) {
      if (!globe3D.ready || state.mapMode !== '3d') return;
      const rect = globe3D.renderer.domElement.getBoundingClientRect();
      globe3D.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      globe3D.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      globe3D.raycaster.setFromCamera(globe3D.pointer, globe3D.camera);
      const hits = globe3D.raycaster.intersectObjects(Object.values(globe3D.satMeshes));
      if (hits.length && hits[0].object.userData.satId) {
        selectSatellite(hits[0].object.userData.satId, true);
        return;
      }
      if (globePoints3D && globePoints3D.geometry.drawRange.count > 0) {
        const ptHits = globe3D.raycaster.intersectObject(globePoints3D);
        if (ptHits.length && typeof ptHits[0].index === 'number') {
          const hitSatId = globePointIndexToSatId[ptHits[0].index];
          if (hitSatId) selectSatellite(hitSatId, true);
        }
      }
    }

function resize3DGlobe() {
      if (!globe3D.ready) return;
      const wrap = document.getElementById('globe-3d-wrap');
      if (!wrap) return;
      const w = wrap.clientWidth || window.innerWidth || 300;
      const h = wrap.clientHeight || window.innerHeight || 300;
      globe3D.camera.aspect = w / Math.max(1, h);
      globe3D.camera.updateProjectionMatrix();
      globe3D.renderer.setSize(w, h, false);
    }

function fly3DCameraTo(lat, lon, dist = 15.8) {
      globe3D.targetLat = Math.max(-80, Math.min(80, lat));
      globe3D.targetLon = lon;
      if (typeof dist === 'number') globe3D.targetDist = Math.max(GLOBE_R + 1.8, Math.min(44, dist));
      syncLeafletFrom3DCamera();
    }

function render3DGlobeFrame() {
      if (!globe3D.ready || state.mapMode !== '3d') return;

      globe3D.lat += (globe3D.targetLat - globe3D.lat) * 0.14;
      globe3D.lon += (globe3D.targetLon - globe3D.lon) * 0.14;
      globe3D.dist += (globe3D.targetDist - globe3D.dist) * 0.14;

      const camPos = latLonAltToVec3(globe3D.lat, globe3D.lon, globe3D.dist);
      globe3D.camera.position.copy(camPos);
      globe3D.camera.lookAt(0, 0, 0);

      if (globe3D.cloudMesh) {
        globe3D.cloudMesh.visible = !!state.settings.showClouds3D;
        globe3D.cloudMesh.rotation.y += 0.00025;
      }

      globe3D.renderer.render(globe3D.scene, globe3D.camera);

      const wrap = document.getElementById('globe-3d-wrap');
      if (!wrap) return;
      const w = wrap.clientWidth, h = wrap.clientHeight;
      const camLen = camPos.length();
      const camDir = camPos.clone().normalize();
      const tmp = new THREE.Vector3();

      Object.keys(globe3D.satMeshes).forEach(satId => {
        const mesh = globe3D.satMeshes[satId];
        const el = globe3D.labelEls[satId];
        if (!mesh || !el) return;

        const satPos = mesh.position;
        const satLen = satPos.length();
        const cosAngle = satPos.clone().normalize().dot(camDir);
        const maxHorizonAngle = Math.acos(Math.min(1, GLOBE_R / camLen)) + Math.acos(Math.min(1, GLOBE_R / satLen));
        const visible = Math.acos(Math.max(-1, Math.min(1, cosAngle))) < maxHorizonAngle;

        if (!visible) {
          el.style.display = 'none';
          return;
        }

        tmp.copy(satPos).project(globe3D.camera);
        if (tmp.z > 1) {
          el.style.display = 'none';
          return;
        }
        const sx = (tmp.x * 0.5 + 0.5) * w;
        const sy = (-tmp.y * 0.5 + 0.5) * h;
        const satObj = SATELLITE_BY_ID.get(satId);
        const posObj = state.positions[satId];
        const showLabel = (satObj && isSatWatchingBD(satObj, posObj)) || state.insideBDSet.has(satId);
        if (!showLabel || sx < -40 || sx > w + 40 || sy < -40 || sy > h + 40) {
          el.style.display = 'none';
          return;
        }
        el.style.display = 'block';
        el.style.left = sx + 'px';
        el.style.top = sy + 'px';
      });
    }
