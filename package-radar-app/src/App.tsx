import { Navigate, Route, Routes } from 'react-router'
import './App.css'
import Home from './HomePage/Home'
import ReportPage from './ReportPage/ReportPage'

function App() {
  return (
    <Routes>
      <Route path="/home" element={<Home/>}/>
      <Route path="/package/:ecosystem/:packageName/latest" element={<ReportPage/>}/>
      <Route path="/package/:ecosystem/:scope/:packageName/latest" element={<ReportPage/>}/>
      <Route path="/package/:ecosystem/:scope/:packageName/id/:reportId" element={<ReportPage/>}/>
      <Route path="/package/:ecosystem/:packageName/id/:reportId" element={<ReportPage/>}/>

      <Route path="*" element={<Navigate to="/home" replace />}/>
    </Routes>
  )
}

export default App
