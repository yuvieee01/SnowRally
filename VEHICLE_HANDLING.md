# Vehicle handling

## Redesign

The planar simulation runs at 120 Hz. World velocity remains independent of heading. Steering is rate-limited and scaled with speed and the player's sensitivity setting. A geometric turn request blends into a grip-limited yaw target as speed rises. Normalised steering scales that limit so small commands retain authority.

The body-frame lateral velocity is reduced by a bounded acceleration. Shift progressively reduces rear grip while steering at speed. Releasing it restores grip at a separate rate. Countersteer assistance is bounded, scaled by surface grip and reduced when the player's command disagrees. XP requires Shift and a controlled slip angle. The simulation interpolates position and heading for rendering. The wheels follow simulated steering, and body roll follows lateral acceleration.

The surface configuration controls lateral grip, drive, braking and resistance. Cornering consumes longitudinal reserve. Deep snow reduces drive and increases resistance. The speedometer uses the magnitude of world velocity in metres per second multiplied by 3.6.

## References

- [DUSTLINE vehicle implementation](https://github.com/matkrupinski/dustline-racing/blob/main/src/game/vehicle.js) keeps world velocity separate from heading and limits steering with speed. Its model is a useful comparison for planar integration.
- [Neon Drift vehicle implementation](https://github.com/ms34/neon-drift/blob/main/src/game/vehicle.js) bounds lateral correction and relates yaw authority to available grip. Its proportional steering ceiling informed the redesign.
- [Godot drift mechanics controller](https://github.com/MaximePierron/godot_drift_mechanics/blob/master/raycast_car.gd) uses wheel contact velocities and progressive rear grip changes.
- [ArcadeVehiclePhysics](https://github.com/benmcinnes/ArcadeVehiclePhysics) demonstrates tunable lateral friction in Unity.
- [Unity wheel friction documentation](https://docs.unity.com/en-us/engine/6000.3/manual/physics-section/physics-overview/collision-section/collider-shapes/wheel-colliders/friction) describes slip-based friction.

GitHub licence metadata reported MIT for ArcadeVehiclePhysics and no licence for the other three repositories. No source was copied. The model is independently implemented and does not depend on Unity or Godot.

## Parameters

See src/config.ts. Steering limits and rates control wheel response. Yaw response controls convergence, and yaw grip margin sets the lateral acceleration budget for turning. Front and rear shares allocate available lateral acceleration. Drift grip and recovery rates control transitions. Lateral response controls the rate of slip correction. The assist limit, strength, yaw damping and ramp constrain stabilization. Drift angle and speed limits determine reward eligibility. Surface grip, brake, drive and resistance values govern each surface.

## Calibration and limitations

Run npm run calibrate for the isolated straight snow rig. It reports 1.442 s to 60 km/h, 2.775 s to 100 km/h, a 136.8 km/h normal maximum and 305.88 m in ten seconds. Braking from 100 km/h takes 1.092 s and 14.46 m in this simplified rig. These are prototype values.

The yaw target is an arcade approximation. There is no suspension load transfer or individual wheel rigid-body simulation. Browser verification and owner approval of subjective driving feel remain pending.
