export interface SpecSuggestion {
  label: string;
  value: string;
  hint?: string;
}

export interface TagSuggestionGroup {
  id: 'resume' | 'mechanisms' | 'robotics';
  label: string;
  tags: string[];
}

export const RESUME_AND_ROLE_TAG_GROUPS: TagSuggestionGroup[] = [
  {
    id: 'resume',
    label: 'My Resume Skills',
    tags: [
      'SolidWorks',
      'Onshape',
      'Fusion 360',
      'AutoCAD',
      'Ansys FEA',
      'MATLAB / Simulink',
      'ROS 2',
      'Python',
      'GD&T (ASME Y14.5)',
      'DFM / DFA',
      'PCB Design',
      'CNC Milling & Lathe',
      'Waterjet / Laser Cutting',
      'FDM 3D Printing',
      'Welding Drawings',
    ],
  },
  {
    id: 'mechanisms',
    label: 'Mechanisms & Actuation',
    tags: [
      'Electromechanical Actuation',
      'Mechanism Design',
      'Power Transmission',
      'Lead Screw Drive',
      'Belt & Pulley Drive',
      'Gear Train Design',
      'Tolerance Stackup',
      'DFMEA',
      'Hertzian Contact Analysis',
      'Sheet Metal Design',
      'Structural Sizing',
      'Precision Machining',
      'Fastener & Joint Design',
      'Cable & Winch Systems',
    ],
  },
  {
    id: 'robotics',
    label: 'Robotics & Mechatronics',
    tags: [
      'Robotic End-Effectors',
      'Kinematics & Dynamics',
      'Mechatronic Integration',
      'Sensor Integration',
      'Closed-Loop Control',
      'URDF / Multibody Sim',
      'High-Voltage Packaging',
      'Mobile Robotics',
      'Test Rig & Validation',
      'Sealing & Waterproofing',
      'Pneumatic Actuation',
      'Thermal Management',
    ],
  },
];

export const COMMON_SPEC_TEMPLATES: {
  category: string;
  specs: SpecSuggestion[];
}[] = [
  {
    category: 'Actuation & Kinematics',
    specs: [
      {
        label: 'Actuator & Motor',
        value: '[Motor type, peak torque / RPM]',
        hint: 'Common robotics/mechanisms hiring metric',
      },
      {
        label: 'Transmission / Reduction',
        value: '[Gear or belt ratio, screw pitch]',
        hint: 'Clarifies speed vs. force trade',
      },
      {
        label: 'Workspace / Stroke',
        value: '[Total travel mm or DOF range]',
        hint: 'Quantifies mechanism kinematics',
      },
      {
        label: 'Cycle Speed / Velocity',
        value: '[Nominal speed or cycle time]',
        hint: 'Shows dynamic performance',
      },
      {
        label: 'Positioning Repeatability',
        value: '[± mm or ± deg measured]',
        hint: 'Precision & backlash metric',
      },
    ],
  },
  {
    category: 'Loads & Structure',
    specs: [
      {
        label: 'Design Load / Payload',
        value: '[Rated payload or peak force]',
        hint: 'Anchors structural sizing',
      },
      {
        label: 'Factor of Safety',
        value: '[e.g. > 2.0 static yield FoS]',
        hint: 'Core structural FEA deliverable',
      },
      {
        label: 'Max Deflection / Stiffness',
        value: '[< X mm under peak load]',
        hint: 'Stiffness & freeplay validation',
      },
      {
        label: 'Mass & Envelope',
        value: '[Total mass, L × W × H mm]',
        hint: 'Packaging constraint context',
      },
      {
        label: 'Cycle Life / Reliability',
        value: '[Target cycles or test hours]',
        hint: 'Durability & wear verification',
      },
    ],
  },
  {
    category: 'Analysis, CAD & Validation',
    specs: [
      {
        label: 'CAD & Drawings',
        value: 'SolidWorks / Onshape · GD&T (ASME Y14.5)',
        hint: 'Highlights drafting & tolerance skills',
      },
      {
        label: 'Analysis & Simulation',
        value: 'First-Principles Calcs · Ansys / Static FEA',
        hint: 'Connects hand calcs to simulation',
      },
      {
        label: 'Risk & Failure Analysis',
        value: 'DFMEA · Tolerance Stackup',
        hint: 'Production engineering discipline',
      },
      {
        label: 'Sensing & Control',
        value: '[Encoders, load cells, current sensing, MCU]',
        hint: 'Mechatronic integration detail',
      },
      {
        label: 'Validation & Testing',
        value: '[Bench test / prototype verification result]',
        hint: 'Proves hardware worked on bench',
      },
    ],
  },
];

export const PROJECT_SUGGESTIONS: Record<
  string,
  { tags: string[]; specs: SpecSuggestion[] }
> = {
  'tesla-linear-actuator': {
    tags: [
      'Electromechanical Actuation',
      'DFMEA',
      'GD&T (ASME Y14.5)',
      'Hertzian Contact Analysis',
      'Lead Screw Drive',
      'Tolerance Stackup',
      'Ansys FEA',
      'DFM / DFA',
    ],
    specs: [
      {
        label: 'Analysis & Validation',
        value: 'Euler Buckling · Whirling Speed · Hertzian Stress (27 MPa) · DFMEA',
        hint: 'Captures analytical rigor from your text',
      },
      {
        label: 'Slider Strain Limit',
        value: '< 3% peak shear strain on Delrin pads',
        hint: 'Directly backs fatigue-free wear claim',
      },
      {
        label: 'CAD & Drawings',
        value: 'Full GD&T Drawing Package (CNC / Sheet Metal)',
        hint: 'Highlights production handoff readiness',
      },
      {
        label: 'Factor of Safety',
        value: '[verify: e.g. > 2.0 yield FoS on mounting brackets]',
        hint: 'Quantifies your static FEA result',
      },
    ],
  },
  'robot-hand-mirroring': {
    tags: [
      'Robotic End-Effectors',
      'Tendon-Driven Hand',
      'PCB Design',
      'FDM 3D Printing',
      'OpenCV',
      'Mechatronic Integration',
      'Reverse Kinematics',
      'Python',
    ],
    specs: [
      {
        label: 'Electronics & PCB',
        value: 'Custom 2-Layer Power/Signal PCB (12V -> 5V, 1.5A Reg)',
        hint: 'Highlights PCB Design from your resume',
      },
      {
        label: 'Latency & Tracking Rate',
        value: '[verify: e.g. 30 Hz MediaPipe -> ROS2 teleop]',
        hint: 'Standard robotics teleop benchmark',
      },
      {
        label: 'Compliance & Flexure',
        value: '3D-Printed 85A TPU Flexure Joints + Low-Friction Tendons',
        hint: 'Specifies passive joint compliance',
      },
      {
        label: 'CAD & Prototyping',
        value: 'SolidWorks · Multi-Material FDM (PLA + 85A TPU)',
        hint: 'Names tooling & fabrication flow',
      },
    ],
  },
  'inductive-autonomous-charging-robot': {
    tags: [
      'Onshape',
      'Sheet Metal Design',
      'High-Voltage Packaging',
      'Welding Drawings',
      'Ansys FEA',
      'DFM / DFA',
      'Mechatronic Integration',
      'System Integration',
    ],
    specs: [
      {
        label: 'CAD & Drawings',
        value: 'Onshape Multi-Part Assembly · Sheet Metal & Weldment Drawings',
        hint: 'Matches your Inductive resume bullet',
      },
      {
        label: 'Structural Analysis',
        value: 'Static FEA on Battery Subframe & Arm Pedestal Mounts',
        hint: 'Shows FEA validation under arm torque',
      },
      {
        label: 'High-Voltage Packaging',
        value: '[verify: e.g. 48V / 400V DC isolation, E-stop loop]',
        hint: 'Key EV/robotics integration detail',
      },
      {
        label: 'System Mass & Runtime',
        value: '[verify: total curb weight & operating hours]',
        hint: 'Clarifies UGV payload margin',
      },
    ],
  },
  'cable-robot-iteration-2': {
    tags: [
      'SolidWorks',
      'Electromechanical Actuation',
      'Closed-Loop Control',
      'Sensor Integration',
      'Power Transmission',
      'High-Speed Winch',
      'Test Rig & Validation',
      'DFM / DFA',
    ],
    specs: [
      {
        label: 'Frame Span',
        value: '8 ft × 8 ft Modular Extrusion Catch Envelope',
        hint: 'Completes the truncated frame spec cleanly',
      },
      {
        label: 'Peak Line Speed',
        value: '[verify: max cable velocity m/s at 3,000 RPM]',
        hint: 'Connects winch RPM to catch performance',
      },
      {
        label: 'Factor of Safety',
        value: '[verify: dynamic catch peak load FoS]',
        hint: 'Quantifies impact load survivability',
      },
      {
        label: 'Sensing & Telemetry',
        value: 'High-Rate Motor Encoders + Inline Tension Load Cell',
        hint: 'Highlights closed-loop hardware',
      },
    ],
  },
  'ping-pong-robot': {
    tags: [
      'MATLAB / Simulink',
      'Gantry Kinematics',
      'Belt & Pulley Drive',
      'Python',
      'High-Speed Actuation',
      'Closed-Loop Control',
      'FDM 3D Printing',
      'Sensor Integration',
    ],
    specs: [
      {
        label: 'Trajectory & Control',
        value: '3D Stereo Vision Prediction + Closed-Loop Stepper/Servo Drive',
        hint: 'Clarifies perception-to-actuation loop',
      },
      {
        label: 'Cycle Response Time',
        value: '[verify: e.g. < 150 ms intercept positioning]',
        hint: 'Key high-speed robotics metric',
      },
      {
        label: 'Paddle Kinematics',
        value: '2-Axis X-Y Belt Gantry + 2-DOF Direct-Drive Gimbal',
        hint: 'Summarizes total DOF cleanly',
      },
      {
        label: 'Structure & Fabrication',
        value: 'T-Slot Aluminum Extrusion · Laser Cut Plates · FDM Brackets',
        hint: 'Names fabrication methods clearly',
      },
    ],
  },
  'catamaran-ocean-drone': {
    tags: [
      'SolidWorks',
      'Composite Layup',
      'CNC Delrin',
      'Control Surfaces',
      'Mechatronic Integration',
      'Sealing & Waterproofing',
      'Hydrodynamics',
      'Autonomy',
    ],
    specs: [
      {
        label: 'Propulsion & Steering',
        value: 'Tail-Vane Actuated Rigid Wingsail + Dual Synchronized Rudders',
        hint: 'Sharpens passive-stabilized wingsail mechanism',
      },
      {
        label: 'Environmental Sealing',
        value: 'Waterproofed Electronics Hull Bay & Sealed Servo Bulkheads',
        hint: 'Highlights marine reliability engineering',
      },
      {
        label: 'Dimensions & Displacement',
        value: '[verify: hull length, beam width, displacement kg]',
        hint: 'Standard marine vehicle spec',
      },
      {
        label: 'Simulation & Sizing',
        value: 'CFD Drag & Lift Polars for NACA Wingsail Optimization',
        hint: 'Quantifies CFD contribution',
      },
    ],
  },
  'drone-catch-cable-robot': {
    tags: [
      'SolidWorks',
      'Lead Screw Drive',
      'Gear Train Design',
      'FDM 3D Printing',
      'Electromechanical Actuation',
      'Precision Machining',
      'Cable & Winch Systems',
    ],
    specs: [
      {
        label: 'Power & Reduction',
        value: '[verify: motor model + spur/belt gear reduction]',
        hint: 'Pairs well with 3,000 RPM spec',
      },
      {
        label: 'Spooling Capacity',
        value: '[verify: Dyneema line diameter & max length]',
        hint: 'Key winch sizing parameter',
      },
      {
        label: 'Prototyping & Validation',
        value: 'SolidWorks CAD + Iterative 3D-Printed Bench Prototypes',
        hint: 'Matches Sentien resume wording',
      },
    ],
  },
  'construction-outrigger-fea': {
    tags: [
      'Autodesk Inventor',
      'Dynamic Simulation',
      'URDF / Multibody Sim',
      'SolidWorks / CAD',
      'Electromechanical Actuation',
      'Welding & Structural',
      'Tolerance Stackup',
    ],
    specs: [
      {
        label: 'Outrigger Stroke & Lift',
        value: '215 mm Stroke (190 mm clearance + 25 mm chassis jack)',
        hint: 'Quantifies outrigger kinematic envelope',
      },
      {
        label: 'Factor of Safety',
        value: '[verify: e.g. > 2.0 FoS under asymmetric UR20 reach tipping]',
        hint: 'Core FEA verification metric',
      },
      {
        label: 'Digital Twin Scope',
        value: '700+ Part URDF Assemblies (Materials, Mass & CoM Verified)',
        hint: 'Directly reflects your Raise resume bullet',
      },
      {
        label: 'Tipping Margin',
        value: 'Full Static Stability Under Dual Extended UR20 Payloads',
        hint: 'Connects simulation directly to safety goal',
      },
    ],
  },
  'modular-bracket-gripper': {
    tags: [
      'Robotic End-Effectors',
      'Waterjet / Laser Cutting',
      'DFM / DFA',
      'Pneumatic Actuation',
      'GD&T (ASME Y14.5)',
      'Fastener & Joint Design',
      'Fabrication Drawings',
    ],
    specs: [
      {
        label: 'Grip Safety Factor',
        value: '[verify: friction clamp FoS vs 5 lb vertical + dynamic acceleration]',
        hint: 'Key end-effector sizing check',
      },
      {
        label: 'Part Count & DFM',
        value: 'Modular Stack of Flat Waterjet Plates + Standard Dowels/Bolts',
        hint: 'Shows low-cost manufacturability',
      },
      {
        label: 'CAD & Drawings',
        value: 'Shop Fabrication Drawings · Waterjet DXF & Clamp Stack',
        hint: 'Reflects Raise resume deliverable',
      },
    ],
  },
  'autonomous-underwater-robot': {
    tags: [
      'SolidWorks',
      'Mechanism Design',
      'O-Ring & Seal Design',
      'Robotic End-Effectors',
      'Gear Train Design',
      'FDM / SLA 3D Printing',
      'DFM / DFA',
    ],
    specs: [
      {
        label: 'Operating Depth Rating',
        value: '[verify: e.g. 15 ft / 5 m RoboSub Competition Pool]',
        hint: 'Grounds waterproofing & seal design',
      },
      {
        label: 'CAD & Manufacturing',
        value: 'SolidWorks · Machined Acrylic, CNC Aluminum & Oil-Filled Servos',
        hint: 'Summarizes AUV fabrication mix',
      },
      {
        label: 'Servo Multiplexing',
        value: '2× Actuated Payloads (Dual Drop + Dual Launch) per Single Servo',
        hint: 'Highlights clever actuator count reduction',
      },
    ],
  },
  'anti-tangle-drone-winch': {
    tags: [
      'Diamond Reversing Screw',
      'Power Transmission',
      'SolidWorks',
      'CNC Milling & Lathe',
      'Cycle Life Testing',
      'FDM 3D Printing',
      'DFM / DFA',
    ],
    specs: [
      {
        label: 'Gear Ratio & Pitch',
        value: '[verify: drum-to-screw gear ratio matched to line OD]',
        hint: 'Explains how uniform layer pitch is guaranteed',
      },
      {
        label: 'Operating Speed',
        value: 'Synchronized Traverse Up to 3,000 RPM Drum Speed',
        hint: 'Connects anti-tangle winch to high-speed catch',
      },
      {
        label: 'CAD & Validation',
        value: 'SolidWorks Kinematic Sizing + Iterative 3D-Printed Pawl Testing',
        hint: 'Highlights test-driven iteration',
      },
    ],
  },
  'scrubtious-bottle-scrubber': {
    tags: [
      'SolidWorks',
      'Fusion 360',
      'Consumer Product Design',
      'Mechanism Design',
      'Prototyping & Testing',
      'Tolerance Fit',
      'Ergonomics',
    ],
    specs: [
      {
        label: 'CAD & Prototyping',
        value: 'SolidWorks · Iterative SLA/FDM Functional Prototypes',
        hint: 'Shows hands-on DFM iteration',
      },
      {
        label: 'Spring Return Life',
        value: '[verify: stainless return spring stroke & force]',
        hint: 'Quantifies ergonomic actuation feel',
      },
      {
        label: 'Target Materials',
        value: 'Injection-Molded Polypropylene / ABS + Stainless Spring',
        hint: 'Clarifies production material intent',
      },
    ],
  },
  'first-tech-challenge-robotics': {
    tags: [
      'SolidWorks',
      'Autodesk Inventor',
      'CNC Milling & Lathe',
      'Waterjet / Laser Cutting',
      'Gear Train Design',
      'Belt & Pulley Drive',
      'Design & Fabrication',
    ],
    specs: [
      {
        label: 'Fabrication Methods',
        value: 'CNC Aluminum Plate, Laser-Cut Polycarbonate, FDM PLA/TPU',
        hint: 'Matches resume manufacturing skills',
      },
      {
        label: 'Subsystems Designed',
        value: 'Mecanum Drivetrain, Compliant Intake, Linear Lift & Scorer Arm',
        hint: 'Clarifies concrete mechanism ownership',
      },
      {
        label: 'Competition Milestones',
        value: '[verify: best Regional / State award or ranking]',
        hint: 'Gives recruiters outcome proof',
      },
    ],
  },
};
