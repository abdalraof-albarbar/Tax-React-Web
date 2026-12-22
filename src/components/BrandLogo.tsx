import logo from "../assets/illustrations/logo.webp";

// The name "رصد" is written next to the logo, so screen readers skip the picture.
export default function BrandLogo() {
  return <img className="brand-logo" src={logo} alt="" width={48} height={48} />;
}
