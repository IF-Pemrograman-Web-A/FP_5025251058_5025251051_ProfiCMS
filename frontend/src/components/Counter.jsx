import { useState } from 'react'

function Counter() {
  const [count, setCount] = useState(0)

  return (
    <div>
      <h2>Jumlah Like: {count}</h2>

      <button onClick={() => setCount(count + 1)}>
        Like
      </button>
    </div>
  )
}

export default Counter
