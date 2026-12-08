

import React,{useState} from 'react';

export default function Dummy() {
    const [count, setCount] = useState(0);
  return (
    <div>
      <h1>Dummy Page</h1>
      <p>This is a dummy page for testing purposes.</p>
      <p>Count: {count}</p>
      <button onClick={() => setCount(count + 1)}>Increment</button>
    </div>
  );
}