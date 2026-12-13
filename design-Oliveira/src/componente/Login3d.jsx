
import { Canvas, useFrame } from '@react-three/fiber'
import { Float, Environment } from '@react-three/drei'
import { useRef } from 'react'

function OrangeSphere() {
  const sphere = useRef()

  useFrame((state) => {
    if (sphere.current) {
      sphere.current.rotation.x = state.clock.elapsedTime * 0.2
      sphere.current.rotation.y = state.clock.elapsedTime * 0.35
      sphere.current.scale.setScalar(
        1 + Math.sin(state.clock.elapsedTime * 2) * 0.04
      )
    }
  })

  return (
    <Float speed={2} rotationIntensity={0.5} floatIntensity={1}>
      <mesh ref={sphere}>
        <icosahedronGeometry args={[1.5, 4]} />
        <meshPhysicalMaterial
          color="#ff7900"
          roughness={0.2}
          metalness={0.5}
          clearcoat={1}
          clearcoatRoughness={0.1}
        />
      </mesh>
    </Float>
  )
}

export default function Login3D() {
  return (
    <div className="w-full h-[350px]">
      <Canvas camera={{ position: [0, 0, 5], fov: 45 }}>
        <ambientLight intensity={1} />
        <pointLight position={[3, 3, 3]} intensity={3} color="#ff7900" />
        <pointLight position={[-3, -2, 2]} intensity={2} color="#ffffff" />
        <OrangeSphere />
        <Environment preset="city" />
      </Canvas>
    </div>
  )
}

