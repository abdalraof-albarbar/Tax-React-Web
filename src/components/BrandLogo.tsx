import logo from "../assets/illustrations/logo.webp";

// The official logo of the Libyan tax authority. The CSS sets its size on each page.
export default function BrandLogo() {
  return <img className="brand-logo" src={logo} alt="شعار مصلحة الضرائب، وزارة المالية، دولة ليبيا" width={384} height={384} />;
}
